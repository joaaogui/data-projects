import "server-only";

import type { KingshotAccountResponse, KingshotPlayer } from "@/lib/types";

const API_BASE = "https://api.mightpulse.com/v1";
const CACHE_TTL_MS = 30 * 60 * 1000;

interface UpstreamEnvelope {
  player?: unknown;
  heroes?: unknown;
  ranks?: unknown;
  gov_gear?: unknown;
  troops?: unknown;
  cached_at?: unknown;
  age_seconds?: unknown;
  fresh?: unknown;
}

interface CacheEntry {
  expiresAt: number;
  value: KingshotAccountResponse;
}

let cache: CacheEntry | null = null;

export class MightPulseError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "MightPulseError";
  }
}

function parsePlayer(value: unknown): KingshotPlayer {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new MightPulseError(
      "INVALID_RESPONSE",
      "The stats service returned an unexpected player profile.",
      502,
    );
  }
  const player = value as Record<string, unknown>;
  return {
    ...player,
    ...(Array.isArray(player.heroes) ? { heroes: player.heroes as KingshotPlayer["heroes"] } : { heroes: undefined }),
    ...(player.ranks && typeof player.ranks === "object" && !Array.isArray(player.ranks)
      ? { ranks: player.ranks as KingshotPlayer["ranks"] }
      : { ranks: undefined }),
  } as KingshotPlayer;
}

export async function getKingshotAccount(
  options: { refresh?: boolean } = {},
): Promise<KingshotAccountResponse> {
  const apiKey = process.env.MIGHTPULSE_API_KEY?.trim();
  const governorId = process.env.KINGSHOT_GOVERNOR_ID?.trim();
  if (!apiKey || !governorId) {
    throw new MightPulseError(
      "CONFIGURATION_MISSING",
      "Set MIGHTPULSE_API_KEY and KINGSHOT_GOVERNOR_ID in the app environment.",
      503,
    );
  }

  if (!options.refresh && cache && cache.expiresAt > Date.now()) {
    return cache.value;
  }

  const id = encodeURIComponent(governorId);
  const params = new URLSearchParams({ include: "base,heroes,ranks,gov_gear,troops" });
  if (options.refresh) params.set("max_age", "300");

  let response: Response;
  try {
    response = await fetch(`${API_BASE}/players/${id}?${params.toString()}`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(options.refresh ? 95_000 : 15_000),
    });
  } catch {
    throw new MightPulseError(
      "PROVIDER_UNAVAILABLE",
      "Could not reach the player stats service. Try again in a moment.",
      502,
    );
  }

  if (response.status === 401) {
    throw new MightPulseError(
      "INVALID_API_KEY",
      "The stats service rejected the API key. Check MIGHTPULSE_API_KEY.",
      503,
    );
  }
  if (response.status === 404) {
    throw new MightPulseError(
      "PLAYER_NOT_FOUND",
      "The stats service could not find this Governor ID.",
      404,
    );
  }
  if (response.status === 202) {
    throw new MightPulseError(
      "LOOKUP_PENDING",
      "The service is still collecting this player profile. Try again shortly.",
      202,
    );
  }
  if (response.status === 429) {
    throw new MightPulseError(
      "RATE_LIMITED",
      "The stats service rate limit was reached. Wait before refreshing.",
      429,
    );
  }
  if (!response.ok) {
    throw new MightPulseError(
      "PROVIDER_ERROR",
      "The stats service could not return this player profile.",
      502,
    );
  }

  let body: UpstreamEnvelope;
  try {
    body = (await response.json()) as UpstreamEnvelope;
  } catch {
    throw new MightPulseError(
      "INVALID_RESPONSE",
      "The stats service returned unreadable profile data.",
      502,
    );
  }

  const ageSeconds = typeof body.age_seconds === "number" ? body.age_seconds : null;
  const cachedAt = typeof body.cached_at === "number"
    ? new Date(body.cached_at * 1000).toISOString()
    : typeof body.cached_at === "string"
      ? body.cached_at
      : null;
  const basePlayer = parsePlayer(body.player);
  const result: KingshotAccountResponse = {
    player: {
      ...basePlayer,
      ...(Array.isArray(body.heroes) ? { heroes: body.heroes as KingshotPlayer["heroes"] } : {}),
      ...(body.ranks && typeof body.ranks === "object" && !Array.isArray(body.ranks)
        ? { ranks: body.ranks as KingshotPlayer["ranks"] }
        : {}),
      ...(body.gov_gear !== undefined ? { gov_gear: body.gov_gear } : {}),
      ...(body.troops !== undefined ? { troops: body.troops as KingshotPlayer["troops"] } : {}),
    },
    fetchedAt: new Date().toISOString(),
    cachedAt,
    ageSeconds,
    fresh: typeof body.fresh === "boolean" ? body.fresh : null,
  };
  cache = { expiresAt: Date.now() + CACHE_TTL_MS, value: result };
  return result;
}
