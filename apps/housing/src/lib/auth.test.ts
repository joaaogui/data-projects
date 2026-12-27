import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  AUTH_COOKIE_NAME,
  authenticateCredentials,
  authSession,
  changePassword,
  createAuthAccount,
  isAuthenticated,
  newSessionToken,
  requireAuth,
  sanitizeNextPath,
  saveAccount,
  sessionHashFor,
} from "./auth";

function req(headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/qa", { method: "POST", headers });
}

describe("auth", () => {
  const original = process.env.HOUSING_AUTH_TOKEN;
  beforeEach(() => {
    delete process.env.HOUSING_AUTH_TOKEN;
  });
  afterEach(() => {
    if (original === undefined) delete process.env.HOUSING_AUTH_TOKEN;
    else process.env.HOUSING_AUTH_TOKEN = original;
  });

  it("accepts the legacy token header while deployments transition", async () => {
    process.env.HOUSING_AUTH_TOKEN = "legacy-test-token";
    expect(await isAuthenticated(req({ "x-housing-token": "legacy-test-token" }))).toBe(true);
    expect(await isAuthenticated(req({ authorization: "Bearer legacy-test-token" }))).toBe(true);
    expect(await isAuthenticated(req({ "x-housing-token": "wrong" }))).toBe(false);
  });

  it("requires changing the first admin password before protected actions", async () => {
    await saveAccount(createAuthAccount("admin", "admin", true));
    const result = await authenticateCredentials("admin", "admin");
    expect(result?.account.mustChangePassword).toBe(true);
    const sessionToken = newSessionToken();
    await saveAccount({
      ...result!.account,
      sessionHash: sessionHashFor(sessionToken),
    });
    const request = req({ cookie: `${AUTH_COOKIE_NAME}=${sessionToken}` });

    expect(await authSession(request)).toMatchObject({
      configured: true,
      authenticated: false,
      mustChangePassword: true,
    });
    expect((await requireAuth(request))?.status).toBe(403);

    const changed = await changePassword(request, "admin", "a-longer-private-password");
    expect(changed).not.toBeNull();
    expect(await isAuthenticated(req({ cookie: `${AUTH_COOKIE_NAME}=${changed!.sessionToken}` }))).toBe(true);
  });

  it("only redirects to same-origin paths", () => {
    expect(sanitizeNextPath("/x?y=1")).toBe("/x?y=1");
    expect(sanitizeNextPath("//evil.example.com")).toBe("/");
    expect(sanitizeNextPath("https://evil.example.com")).toBe("/");
    expect(sanitizeNextPath(undefined)).toBe("/");
  });
});
