import { createRateLimiter, getClientIp } from "@data-projects/shared";
import { NextResponse } from "next/server";

import { getKingshotAccount, MightPulseError } from "@/lib/mightpulse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const refreshRateLimit = createRateLimiter({ limit: 4, windowMs: 10 * 60 * 1000 });

export async function GET(request: Request) {
  const refresh = new URL(request.url).searchParams.get("refresh") === "1";
  if (refresh) {
    const decision = refreshRateLimit.check(getClientIp(request));
    if (!decision.success) {
      return NextResponse.json(
        { error: { code: "RATE_LIMITED", message: "Refresh limit reached. Try again in a few minutes." } },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(decision.retryAfter ?? 60),
          },
        },
      );
    }
  }
  try {
    const account = await getKingshotAccount({ refresh });
    return NextResponse.json(account, {
      headers: {
        "Cache-Control": "private, no-store",
        ...(account.ageSeconds === null
          ? {}
          : { "X-Source-Age-Seconds": String(account.ageSeconds) }),
      },
    });
  } catch (error) {
    const known = error instanceof MightPulseError;
    const status = known ? error.status : 500;
    const code = known ? error.code : "INTERNAL_ERROR";
    const message = known
      ? error.message
      : "The account could not be loaded right now.";
    return NextResponse.json(
      { error: { code, message } },
      {
        status,
        headers: {
          "Cache-Control": "no-store",
          ...(status === 429 ? { "Retry-After": "60" } : {}),
          ...(status === 202 ? { "Retry-After": "20" } : {}),
        },
      },
    );
  }
}
