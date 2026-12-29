import { parseJsonBody, qaPostSchema, requireSameOrigin } from "@/lib/api-guards";
import { resolveEnabledHiddenCities } from "@/lib/city-config";
import { getCardQuestionsQueueFile } from "@/lib/local-scraper";
import { logger } from "@/lib/logger";
import {
  findRawListingOnDisk,
  generateDiagnosticAnswer,
  getEvaluatedSnapshot,
  sanitizeWeights,
} from "@/lib/qa-answer";
import {
  loadQaStore,
  preservedInstantAnswer,
  sanitizePropertySnapshot,
  saveQaItems,
} from "@/lib/qa-store";
import { computeQaEtag, streamQaItems } from "@/lib/qa-stream";
import type {
  PropertyQuestionItem,
  PropertyQuestionSnapshot,
} from "@/types/housing";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";

export { buildInstantGroundedAnswer, type BsbBenchmark } from "@/lib/qa-answer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const t0 = performance.now();
  const { searchParams } = new URL(request.url);
  if (searchParams.get("stream") === "1") {
    return streamQaItems(request);
  }
  const propertyKey = searchParams.get("propertyKey");
  const status = searchParams.get("status");

  let items = await loadQaStore();
  if (propertyKey) {
    items = items.filter((item) => item.propertyKey === propertyKey);
  }
  if (status === "pending" || status === "answered") {
    items = items.filter((item) => item.status === status);
  }

  const etag = computeQaEtag(items);
  const notModified = request.headers.get("if-none-match") === etag;
  const durationMs = Math.round((performance.now() - t0) * 100) / 100;
  logger.info("api/qa", "GET completed", {
    propertyKey: propertyKey ?? "ALL",
    status: status ?? "ALL",
    itemsCount: items.length,
    notModified,
    durationMs,
  });

  const headers = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    ETag: etag,
  };
  if (notModified) {
    return new NextResponse(null, { status: 304, headers });
  }
  return NextResponse.json({ ok: true, items }, { headers });
}

let qaWriteLockPromise: Promise<unknown> = Promise.resolve();

function withQaWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const next = qaWriteLockPromise.then(task, task);
  qaWriteLockPromise = next.catch(() => {});
  return next;
}

export async function POST(request: Request) {
  const t0 = performance.now();
  const crossSite = requireSameOrigin(request);
  if (crossSite) return crossSite;
  try {
    const parsedBody = await parseJsonBody(request, qaPostSchema);
    if (!parsedBody.ok) return parsedBody.response;
    const body = parsedBody.data;
    const action = body.action;

    if (action === "clear") {
      return await withQaWriteLock(async () => {
        await saveQaItems([]);
        const durationMs = Math.round((performance.now() - t0) * 100) / 100;
        logger.info("api/qa", "POST clear completed", {
          action: "clear",
          propertyKey: null,
          answerSource: null,
          queuedToLocalCursor: false,
          itemsCount: 0,
          durationMs,
        });
        return NextResponse.json({ ok: true, items: [] });
      });
    }

    if (action === "answer") {
      if (!body.id || typeof body.answer !== "string" || !body.answer.trim()) {
        const durationMs = Math.round((performance.now() - t0) * 100) / 100;
        logger.warn("api/qa", "POST answer rejected missing id or answer", {
          action: "answer",
          id: body.id ?? null,
          durationMs,
        });
        return NextResponse.json(
          { ok: false, error: "ID da pergunta e resposta são obrigatórios." },
          { status: 400 },
        );
      }

      return await withQaWriteLock(async () => {
        const items = await loadQaStore({ bypassCache: true, strict: true });
        const idx = items.findIndex((i) => i.id === body.id);
        if (idx === -1) {
          const durationMs = Math.round((performance.now() - t0) * 100) / 100;
          logger.warn("api/qa", "POST answer item not found", {
            action: "answer",
            id: body.id,
            durationMs,
          });
          return NextResponse.json(
            { ok: false, error: "Pergunta não encontrada." },
            { status: 404 },
          );
        }

        const updatedItem: PropertyQuestionItem = {
          ...items[idx]!,
          status: "answered",
          answer: body.answer!.trim(),
          answerSource: "cursor_session",
          answeredAt: new Date().toISOString(),
          instantAnswer: preservedInstantAnswer(items[idx]!),
          awaitingDetailedAnswer: false,
        };
        items[idx] = updatedItem;
        await saveQaItems(items);

        const durationMs = Math.round((performance.now() - t0) * 100) / 100;
        logger.info("api/qa", "POST answer completed", {
          action: "answer",
          id: updatedItem.id,
          propertyKey: updatedItem.propertyKey,
          answerSource: updatedItem.answerSource,
          queuedToLocalCursor: false,
          itemsCount: items.length,
          durationMs,
        });

        return NextResponse.json({ ok: true, item: updatedItem, items });
      });
    }

    if (action === "delete") {
      if (!body.id) {
        const durationMs = Math.round((performance.now() - t0) * 100) / 100;
        logger.warn("api/qa", "POST delete rejected missing id", {
          action: "delete",
          durationMs,
        });
        return NextResponse.json(
          { ok: false, error: "ID da pergunta é obrigatório." },
          { status: 400 },
        );
      }
      return await withQaWriteLock(async () => {
        const items = await loadQaStore({ bypassCache: true, strict: true });
        const nextItems = items.filter((i) => i.id !== body.id);
        await saveQaItems(nextItems);
        const durationMs = Math.round((performance.now() - t0) * 100) / 100;
        logger.info("api/qa", "POST delete completed", {
          action: "delete",
          id: body.id,
          propertyKey: null,
          answerSource: null,
          queuedToLocalCursor: false,
          itemsCount: nextItems.length,
          durationMs,
        });
        return NextResponse.json({ ok: true, items: nextItems });
      });
    }

    // Default action === "ask"
    const propertyKey =
      typeof body.propertyKey === "string"
        ? body.propertyKey.trim().slice(0, 120) || "general"
        : "general";
    const question =
      typeof body.question === "string"
        ? body.question.trim().slice(0, 1500)
        : "";
    if (!question) {
      const durationMs = Math.round((performance.now() - t0) * 100) / 100;
      logger.warn("api/qa", "POST ask rejected empty question", {
        action: "ask",
        propertyKey,
        durationMs,
      });
      return NextResponse.json(
        { ok: false, error: "Digite uma pergunta para enviar ao chat." },
        { status: 400 },
      );
    }

    const weights = sanitizeWeights(body.weights);
    if (request.signal.aborted) {
      return new NextResponse(null, { status: 499 });
    }
    const { evaluatedByKey, topEvaluated, rankedEligible, bsbBenchmark } =
      await getEvaluatedSnapshot(
        weights,
        resolveEnabledHiddenCities({ enabledHiddenCities: body.enabledHiddenCities }),
        request.signal,
      );
    const evaluated =
      propertyKey !== "general"
        ? (evaluatedByKey.get(propertyKey) ?? null)
        : null;
    const rawSnapshotCityCode =
      body.propertySnapshot &&
      typeof body.propertySnapshot === "object" &&
      typeof body.propertySnapshot.cityCode === "string"
        ? body.propertySnapshot.cityCode.slice(0, 20)
        : null;
    const rawListing =
      propertyKey !== "general"
        ? findRawListingOnDisk(
            propertyKey,
            evaluated?.cityCode ?? rawSnapshotCityCode ?? null,
          )
        : null;

    const defaultSnapshot: PropertyQuestionSnapshot = {
      title:
        evaluated?.title ??
        (propertyKey === "general"
          ? "Contexto Geral (Top imóveis filtrados)"
          : propertyKey),
      neighborhood: evaluated?.neighborhood ?? "",
      cityCode: evaluated?.cityCode ?? "",
      street: evaluated?.street ?? "",
      streetNumber: evaluated?.streetNumber ?? null,
      condominiumName: evaluated?.condominiumName ?? null,
      totalMonthly: evaluated?.totalMonthly ?? 0,
      rent: evaluated?.rent ?? 0,
      condoFee: evaluated?.condoFee ?? 0,
      iptu: evaluated?.iptu ?? 0,
      areaM2: evaluated?.areaM2 ?? 0,
      bedrooms: evaluated?.bedrooms ?? 0,
      bathrooms: evaluated?.bathrooms ?? 0,
      parkingSpaces: evaluated?.parkingSpaces ?? 0,
      floor: evaluated?.floor ?? null,
      floorLabel: evaluated?.cardTags.floorTag?.label ?? null,
      furnished: evaluated?.furnished ?? null,
      modernityScore: evaluated?.modernityScore ?? 0,
      finalScore: evaluated?.finalScore ?? 0,
      overallRank: evaluated?.overallRank ?? null,
      cityRank: evaluated?.cityRank ?? null,
      furnitureTier: evaluated?.furnitureTier,
      breakdown: evaluated?.breakdown,
      url: evaluated?.url ?? "",
      shortJustification: evaluated?.shortJustification ?? "",
      description:
        evaluated?.description ?? evaluated?.generatedDescription ?? null,
      thumbnailUrl: evaluated?.samplePhotos?.[0]?.url ?? null,
    };

    const resolvedSnapshot: PropertyQuestionSnapshot = sanitizePropertySnapshot(
      body.propertySnapshot,
      defaultSnapshot,
    );

    const nowIso = new Date().toISOString();
    const itemId = `qa-${Date.now()}-${randomUUID().slice(0, 8)}`;

    let queuedToLocalCursor = false;
    const cursorQueueFile = getCardQuestionsQueueFile();
    if (cursorQueueFile) {
      try {
        appendFileSync(
          /*turbopackIgnore: true*/ cursorQueueFile,
          `${JSON.stringify({
            event: "HOUSING_QUESTION_RECEIVED",
            item: {
              id: itemId,
              propertyKey,
              question,
              createdAt: nowIso,
              propertySnapshot: resolvedSnapshot,
            },
          })}\n`,
          "utf8",
        );
        queuedToLocalCursor = true;
      } catch {
        queuedToLocalCursor = false;
      }
    }

    const diagnostic = await generateDiagnosticAnswer({
      question,
      propertyKey,
      snapshot: resolvedSnapshot,
      evaluated,
      rawListing,
      topEvaluated,
      rankedEligible,
      bsbBenchmark,
      weights,
      contextSummary: body.contextSummary,
      queuedToLocalCursor,
    });

    const newItem: PropertyQuestionItem = {
      id: itemId,
      propertyKey,
      question,
      status: "answered",
      answer: diagnostic.answer,
      answerSource: diagnostic.source,
      awaitingDetailedAnswer: queuedToLocalCursor,
      createdAt: nowIso,
      answeredAt: nowIso,
      propertySnapshot: resolvedSnapshot,
    };

    const nextItems = await withQaWriteLock(async () => {
      const latestItems = await loadQaStore({ bypassCache: true, strict: true });
      const mergedItems = [...latestItems, newItem];
      await saveQaItems(mergedItems);
      return mergedItems;
    });

    const durationMs = Math.round((performance.now() - t0) * 100) / 100;
    logger.info("api/qa", "POST ask completed", {
      action: "ask",
      id: itemId,
      propertyKey,
      answerSource: diagnostic.source,
      queuedToLocalCursor,
      itemsCount: nextItems.length,
      durationMs,
    });

    return NextResponse.json({
      ok: true,
      item: newItem,
      items: nextItems,
      queuedToLocalCursor,
    });
  } catch (err) {
    const durationMs = Math.round((performance.now() - t0) * 100) / 100;
    logger.error("api/qa", "POST failed", {
      durationMs,
      error: err,
    });
    return NextResponse.json(
      {
        ok: false,
        error: "Erro ao processar pergunta sobre o imóvel.",
      },
      { status: 500 },
    );
  }
}
