import { enforceRateLimit, loginSchema, parseWith } from "@/lib/api-guards";
import {
  authenticateCredentials,
  cookieOptions,
  newSessionToken,
  sanitizeNextPath,
  saveAccount,
  sessionHashFor,
} from "@/lib/auth";
import { logger } from "@/lib/logger";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function readBody(request: Request): Promise<{ raw: unknown; isForm: boolean }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return { raw: await request.json().catch(() => null), isForm: false };
  }
  const form = await request.formData().catch(() => null);
  return {
    raw: form
      ? {
          username: form.get("username") ?? "",
          password: form.get("password") ?? "",
          next: form.get("next") ?? undefined,
        }
      : null,
    isForm: true,
  };
}

export async function POST(request: Request) {
  const limited = enforceRateLimit(request, "auth-login", 10, 15 * 60_000);
  if (limited) return limited;

  const { raw, isForm } = await readBody(request);
  const parsed = parseWith(loginSchema, raw);
  const nextPath = sanitizeNextPath(parsed.ok ? parsed.data.next : undefined);
  const result = parsed.ok
    ? await authenticateCredentials(parsed.data.username, parsed.data.password)
    : null;
  logger.info("api/auth", "login attempt", { success: Boolean(result) });

  if (!result) {
    if (isForm) {
      const back = new URL("/login", request.url);
      back.searchParams.set("error", parsed.ok ? "1" : "invalid");
      back.searchParams.set("next", nextPath);
      return NextResponse.redirect(back, 303);
    }
    return NextResponse.json({ ok: false, error: "Usuário ou senha inválidos." }, { status: 401 });
  }

  const sessionToken = newSessionToken();
  const account = {
    ...result.account,
    sessionHash: sessionHashFor(sessionToken),
    updatedAt: new Date().toISOString(),
  };
  await saveAccount(account);

  const next = account.mustChangePassword ? `/change-password?next=${encodeURIComponent(nextPath)}` : nextPath;
  const response = isForm
    ? NextResponse.redirect(new URL(next, request.url), 303)
    : NextResponse.json({ ok: true, mustChangePassword: account.mustChangePassword });
  response.cookies.set("housing_session", sessionToken, cookieOptions());
  return response;
}
