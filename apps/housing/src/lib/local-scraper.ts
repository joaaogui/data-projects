import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Only AVELL may host the scraper checkout. Leave HOUSING_SCRAPER_DIR unset
 * on the Mac. This helper resolves a path and does not enforce host identity.
 */
export function getLocalScraperDir(): string | null {
  if (process.env.VERCEL) return null;
  const dir = process.env.HOUSING_SCRAPER_DIR?.trim();
  if (!dir || !existsSync(/*turbopackIgnore: true*/ dir)) return null;
  return dir;
}

export function getCardQuestionsQueueFile(): string | null {
  const dir = getLocalScraperDir();
  return dir ? join(dir, ".card-questions-queue.jsonl") : null;
}
