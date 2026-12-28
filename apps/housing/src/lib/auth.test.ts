import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  authenticateCredentials,
  authSession,
  changePassword,
  isAuthenticated,
  requireAuth,
  sanitizeNextPath,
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

  it("rejects default credentials and missing sessions", async () => {
    expect(await authenticateCredentials("admin", "admin")).toBeNull();
    expect((await requireAuth(req()))?.status).toBe(401);
    expect((await authSession(req())).authenticated).toBe(false);
    expect(await changePassword(req(), "admin", "unavailable")).toBeNull();
  });

  it("only redirects to same-origin paths", () => {
    expect(sanitizeNextPath("/x?y=1")).toBe("/x?y=1");
    expect(sanitizeNextPath("//evil.example.com")).toBe("/");
    expect(sanitizeNextPath("https://evil.example.com")).toBe("/");
    expect(sanitizeNextPath(undefined)).toBe("/");
  });
});
