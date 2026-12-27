import { enforceRateLimit, parseWith, passwordChangeSchema } from "@/lib/api-guards";
import { changePassword, cookieOptions, requireAuth, sanitizeNextPath } from "@/lib/auth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = enforceRateLimit(request, "auth-password", 5, 15 * 60_000);
  if (limited) return limited;
  const unauthorized = await requireAuth(request, { allowPasswordChange: true });
  if (unauthorized) return unauthorized;

  const contentType = request.headers.get("content-type") ?? "";
  const isForm = !contentType.includes("application/json");
  const raw = isForm
    ? await request.formData().then((form) => ({
        currentPassword: form.get("currentPassword") ?? "",
        newPassword: form.get("newPassword") ?? "",
        next: form.get("next") ?? undefined,
      })).catch(() => null)
    : await request.json().catch(() => null);
  const parsed = parseWith(passwordChangeSchema, raw);
  const nextPath = sanitizeNextPath(parsed.ok ? parsed.data.next : undefined);

  if (!parsed.ok) {
    if (isForm) {
      const back = new URL("/change-password", request.url);
      back.searchParams.set("error", "weak");
      back.searchParams.set("next", nextPath);
      return NextResponse.redirect(back, 303);
    }
    return parsed.response;
  }

  const changed = await changePassword(request, parsed.data.currentPassword, parsed.data.newPassword);
  if (!changed) {
    if (isForm) {
      const back = new URL("/change-password", request.url);
      back.searchParams.set("error", "current");
      back.searchParams.set("next", nextPath);
      return NextResponse.redirect(back, 303);
    }
    return NextResponse.json({ ok: false, error: "Senha atual incorreta." }, { status: 401 });
  }

  const response = isForm
    ? NextResponse.redirect(new URL(nextPath, request.url), 303)
    : NextResponse.json({ ok: true });
  response.cookies.set("housing_session", changed.sessionToken, cookieOptions());
  return response;
}
