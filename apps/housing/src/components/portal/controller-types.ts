import { buildBenchmarkStats } from "@/lib/benchmark-stats";
import type { FilterState } from "@/lib/filter-state";
import type {
  DatasetMeta,
  PropertyCardDTO,
  PropertyQueryRequest,
  PropertyQueryResponse,
} from "@/lib/property-query";
import type { SharedUserPreferences } from "@/types/housing";

export const MAX_CLIENT_QUERY_CACHE_ENTRIES = 24;
export const PREFERENCES_SAVE_DEBOUNCE_MS = 800;
export const WEIGHTS_QUERY_DEBOUNCE_MS = 250;
/** Ignore pushed QA snapshots briefly after a local optimistic change so it isn't undone. */
export const QA_PUSH_MUTATION_GRACE_MS = 1500;
export const MAX_DETAILS_CACHE_ENTRIES = 40;
export const EMPTY_BENCHMARK_STATS = buildBenchmarkStats([]);
export const EMPTY_DETAILS_MAP = new Map<string, PropertyCardDTO>();
export const EMPTY_NEIGHBORHOOD_RESEARCH: NonNullable<DatasetMeta["neighborhoodResearch"]> = {};
export const EMPTY_NEIGHBORHOOD_QOL: NonNullable<DatasetMeta["neighborhoodQol"]> = {};

export interface ListState {
  key: string;
  datasetHash: string;
  items: PropertyCardDTO[];
  total: number;
  facets: PropertyQueryResponse["facets"] | null;
  relaxations: PropertyQueryResponse["relaxations"];
}

export async function postPropertyQuery(
  body: PropertyQueryRequest,
  signal?: AbortSignal,
): Promise<PropertyQueryResponse> {
  const res = await fetch("/api/properties", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new Error(`properties query failed (${res.status})`);
  return (await res.json()) as PropertyQueryResponse;
}

export type HousingPortalProps = {
  initialMeta: DatasetMeta;
  initialQuery: PropertyQueryResponse;
  initialQueryKey: string;
  initialPreferences?: SharedUserPreferences;
  /** Filters from the page URL; they win over the saved preferences. */
  initialUrlFilters?: FilterState | null;
};

export const URL_PUSH_DEBOUNCE_MS = 350;

