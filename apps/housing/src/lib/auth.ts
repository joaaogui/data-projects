import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { readAccount, saveAccount, type AuthAccount } from "./auth-account";

export const AUTH_COOKIE_NAME = "housing_session";
export const AUTH_COOKIE_MAX_AGE_S = 30 * 24 * 60 * 60;


function accountHash(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString("base64url");
}

function passwordMatches(password: string, account: AuthAccount): boolean {
  const expected = Buffer.from(account.passwordHash, "base64url");
  const actual = Buffer.from(accountHash(password, account.salt), "base64url");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function hashSession(session: string): string {
  return createHash("sha256").update(session).digest("hex");
}

function issueSession(account: AuthAccount) {
  const sessionToken = newSessionToken();
  const sessions = Object.fromEntries(Object.entries(account.sessions ?? {})
    .filter(([, expiry]) => expiry > Date.now()).sort((a,b) => b[1]-a[1]).slice(0, 15));
  sessions[hashSession(sessionToken)] = Date.now() + AUTH_COOKIE_MAX_AGE_S * 1000;
  return { sessionToken, sessions };
}

export async function authenticateCredentials(username: string, password: string) {
  const account = await readAccount();
  if (!account || account.mustChangePassword || username !== account.username ||
      !passwordMatches(password, account)) return null;
  const { sessionToken, sessions } = issueSession(account);
  await saveAccount(account, { ...account, sessions, sessionHash: null });
  return { sessionToken };
}

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: AUTH_COOKIE_MAX_AGE_S,
  };
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return null;
}

async function accountForSession(request: Request) {
  const token = readCookie(request, AUTH_COOKIE_NAME);
  if (!token) return null;
  const account = await readAccount();
  if (!account || account.mustChangePassword) return null;
  const id = hashSession(token);
  return (account.sessions?.[id] ?? 0) > Date.now() ? { account, id } : null;
}

export async function authSession(request: Request) {
  return { configured: true, authenticated: await isAuthenticated(request), mustChangePassword: false };
}

export async function isAuthenticated(request: Request): Promise<boolean> {
  const legacyToken = process.env.HOUSING_AUTH_TOKEN?.trim();
  const suppliedLegacyToken = request.headers.get("x-housing-token") ??
    /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (legacyToken && suppliedLegacyToken) {
    const expected = Buffer.from(legacyToken);
    const supplied = Buffer.from(suppliedLegacyToken.trim());
    if (expected.length === supplied.length && timingSafeEqual(expected, supplied)) return true;
  }
  return Boolean(await accountForSession(request));
}

/** Returns an error response when the request is not authenticated, or null to proceed. */
export async function requireAuth(request: Request): Promise<NextResponse | null> {
  if (await isAuthenticated(request)) return null;
  return NextResponse.json(
    { ok: false, error: "Não autenticado. Entre em /login.", login: "/login" },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}

export async function changePassword(request: Request, currentPassword: string, newPassword: string) {
  const session = await accountForSession(request);
  if (!session || !passwordMatches(currentPassword, session.account)) return null;
  const salt = randomBytes(16).toString("base64url");
  const { sessionToken, sessions } = issueSession({ ...session.account, sessions: {} });
  await saveAccount(session.account, {
    ...session.account, salt, passwordHash: accountHash(newPassword, salt), sessionHash: null, sessions,
  });
  return { sessionToken };
}

export async function logout(request: Request) {
  const session = await accountForSession(request);
  if (!session) return;
  const sessions = { ...session.account.sessions };
  delete sessions[session.id];
  await saveAccount(session.account, { ...session.account, sessions });
}

export function sanitizeNextPath(raw: unknown): string {
  return typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\") && !/[\r\n\t]/.test(raw)
    ? raw
    : "/";
}
