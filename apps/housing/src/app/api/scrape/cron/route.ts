import { DEFAULT_SCRAPE_CITY } from "@/lib/city-config";
import { logger } from "@/lib/logger";
import { enqueueScrapeJob } from "@/lib/scrape-jobs";
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

function bearerMatches(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const supplied = Buffer.from(header ?? "");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: "Cron authentication is not configured." },
      { status: 503 },
    );
  }

  if (!bearerMatches(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  try {
    const { status, alreadyRunning } = await enqueueScrapeJob({
      mode: "full_sync",
      cities: [DEFAULT_SCRAPE_CITY],
      neighborhoods: [],
      customUrl: "",
      keys: [],
      maxPages: 5,
    });
    logger.info(
      "api/scrape/cron",
      alreadyRunning ? "Daily sync skipped because a job is active" : "Daily sync queued",
      {
        jobId: status.jobId,
        workerAvailable: status.workerAvailable ?? false,
      },
    );
    return NextResponse.json({ ok: true, alreadyRunning, status });
  } catch (error) {
    logger.error("api/scrape/cron", "Daily sync could not be queued", { error });
    return NextResponse.json(
      {
        ok: false,
        error: "Could not queue daily sync.",
      },
      { status: 500 },
    );
  }
}
