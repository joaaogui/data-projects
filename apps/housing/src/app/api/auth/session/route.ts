import { authSession } from "@/lib/auth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return NextResponse.json(await authSession(request), { headers: { "Cache-Control": "no-store" } });
}
