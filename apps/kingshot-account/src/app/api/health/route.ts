import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const apiKey = Boolean(process.env.MIGHTPULSE_API_KEY?.trim());
  const governorId = Boolean(process.env.KINGSHOT_GOVERNOR_ID?.trim());
  const configured = apiKey && governorId;
  return NextResponse.json(
    {
      status: configured ? "ready" : "needs_configuration",
      configuration: { apiKey, governorId },
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
