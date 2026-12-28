import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./cron/route";
import { POST } from "./run/route";

const enqueue = vi.hoisted(() => vi.fn());
vi.mock("@/lib/scrape-jobs", () => ({ enqueueScrapeJob: enqueue }));
vi.mock("@/lib/auth", () => ({ requireAuth: async () => null }));

afterEach(() => {
  vi.unstubAllEnvs();
  enqueue.mockReset();
});

it("queues only BH for the daily sync", async () => {
  vi.stubEnv("CRON_SECRET", "test-only");
  enqueue.mockResolvedValue({ status: { jobId: "daily" } });
  const response = await GET(new Request("http://localhost/api/scrape/cron", {
    headers: { authorization: "Bearer test-only" },
  }));
  expect(response.status).toBe(200);
  expect(enqueue).toHaveBeenCalledWith(expect.objectContaining({ cities: ["BH"], mode: "full_sync" }));
});

it.each([
  { cities: undefined, expected: ["BH"] },
  { cities: [], expected: ["BH"] },
  { cities: ["RJ"], expected: ["RJ"] },
])("uses BH unless explicitly overridden by $cities", async ({ cities, expected }) => {
  enqueue.mockResolvedValue({ status: { jobId: "manual" } });
  const response = await POST(new Request("http://localhost/api/scrape/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "start", cities }),
  }));
  expect(response.status).toBe(200);
  expect(enqueue).toHaveBeenCalledWith(expect.objectContaining({ cities: expected }));
});
