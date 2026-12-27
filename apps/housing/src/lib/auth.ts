import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createRuntimeKv } from "@/lib/runtime-kv";

export const AUTH_COOKIE_NAME = "housing_session";
export const AUTH_COOKIE_MAX_AGE_S = 30 * 24 * 60 * 60;
const ACCOUNT_KEY = "admin";
const BOOTSTRAP_USERNAME = "admin";
const BOOTSTRAP_PASSWORD = "admin";

interface AuthAccount {
  username: string;
  salt: string;
  passwordHash: string;
  mustChangePassword: boolean;
  sessionHash: string | null;
  updatedAt: string;
}

const authKv = createRuntimeKv<AuthAccount>("auth", 1_000);

function accountHash(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString("base64url");
}

function passwordMatches(password: string, account: AuthAccount): boolean {
  const expected = Buffer.from(account.passwordHash, "base64url");
  const actual = Buffer.from(accountHash(password, account.salt), "base64url");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function makeAccount(
  username: string,
  password: string,
  mustChangePassword: boolean,
  sessionHash: string | null,
): AuthAccount {
  const salt = randomBytes(16).toString("base64url");
  return {
    username,
    salt,
    passwordHash: accountHash(password, salt),
    mustChangePassword,
    sessionHash,
    updatedAt: new Date().toISOString(),
  };
}

export function createAuthAccount(
  username: string,
  password: string,
  mustChangePassword: boolean,
): AuthAccount {
  return makeAccount(username, password, mustChangePassword, null);
}

function hashSession(session: string): string {
  return createHash("sha256").update(session).digest("hex");
}

export const sessionHashFor = hashSession;

async function readAccount(): Promise<AuthAccount | null> {
  return (await authKv.all()).get(ACCOUNT_KEY) ?? null;
}

export async function authenticateCredentials(
  username: string,
  password: string,
): Promise<{ account: AuthAccount; bootstrap: boolean } | null> {
  const stored = await readAccount();
  if (stored) {
    return stored.username === username && passwordMatches(password, stored)
      ? { account: stored, bootstrap: false }
      : null;
  }
  if (username !== BOOTSTRAP_USERNAME || password !== BOOTSTRAP_PASSWORD) return null;
  return {
    account: makeAccount(BOOTSTRAP_USERNAME, BOOTSTRAP_PASSWORD, true, null),
    bootstrap: true,
  };
}

export async function saveAccount(account: AuthAccount): Promise<void> {
  await authKv.set(ACCOUNT_KEY, account);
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
    if (part.slice(0, eq).trim() === name) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return null;
}

async function accountForSession(request: Request): Promise<AuthAccount | null> {
  const account = await readAccount();
  const token = readCookie(request, AUTH_COOKIE_NAME);
  if (!account || !token || !account.sessionHash) return null;
  const actual = Buffer.from(hashSession(token), "hex");
  const expected = Buffer.from(account.sessionHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? account : null;
}

export async function authSession(request: Request): Promise<{
  configured: boolean;
  authenticated: boolean;
  mustChangePassword: boolean;
}> {
  const account = await accountForSession(request);
  return {
    configured: true,
    authenticated: Boolean(account && !account.mustChangePassword),
    mustChangePassword: Boolean(account?.mustChangePassword),
  };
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
  const account = await accountForSession(request);
  return Boolean(account && !account.mustChangePassword);
}

/** Returns an error response when the request is not authenticated, or null to proceed. */
export async function requireAuth(
  request: Request,
  options: { allowPasswordChange?: boolean } = {},
): Promise<NextResponse | null> {
  if (await isAuthenticated(request)) return null;
  const account = await accountForSession(request);
  if (!account) {
    return NextResponse.json(
      { ok: false, error: "Não autenticado. Entre em /login.", login: "/login" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (account.mustChangePassword && !options.allowPasswordChange) {
    return NextResponse.json(
      { ok: false, error: "Defina uma nova senha antes de continuar.", login: "/change-password" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  return null;
}

export async function changePassword(
  request: Request,
  currentPassword: string,
  newPassword: string,
): Promise<{ sessionToken: string } | null> {
  const account = await accountForSession(request);
  if (!account || !passwordMatches(currentPassword, account)) return null;
  const sessionToken = newSessionToken();
  await saveAccount({
    ...makeAccount(account.username, newPassword, false, hashSession(sessionToken)),
    updatedAt: new Date().toISOString(),
  });
  return { sessionToken };
}

export async function logout(request: Request): Promise<void> {
  const account = await accountForSession(request);
  if (account) await saveAccount({ ...account, sessionHash: null, updatedAt: new Date().toISOString() });
}

export function sanitizeNextPath(raw: unknown): string {
  return typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")
    ? raw
    : "/";
}
