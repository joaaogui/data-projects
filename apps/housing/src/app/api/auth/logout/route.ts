import { AUTH_COOKIE_NAME, logout } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  await logout(request);
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(AUTH_COOKIE_NAME);
  return response;
}
