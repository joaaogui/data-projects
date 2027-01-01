export interface PriceMetricInput {
  cityCode: string;
  neighborhood: string;
  totalMonthly: number;
  areaM2: number;
}

export interface NeighborhoodPriceMetric {
  key: string;
  cityCode: string;
  neighborhood: string;
  count: number;
  avgMonthly: number;
  medianMonthly: number;
  minMonthly: number;
  maxMonthly: number;
  avgPerM2: number;
  avgAreaM2: number;
}

function medianOf(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

export function computeNeighborhoodPriceMetrics(
  properties: PriceMetricInput[],
): NeighborhoodPriceMetric[] {
  const buckets = new Map<string, PriceMetricInput[]>();
  for (const p of properties) {
    const k = `${p.cityCode}:${p.neighborhood}`;
    const list = buckets.get(k);
    if (list) list.push(p);
    else buckets.set(k, [p]);
  }

  const rows: NeighborhoodPriceMetric[] = [];
  for (const [key, items] of buckets.entries()) {
    const prices = items.map((p) => p.totalMonthly).sort((a, b) => a - b);
    const sum = prices.reduce((a, b) => a + b, 0);
    const areas = items.map((p) => p.areaM2).filter((a) => a > 0);
    const sumArea = areas.reduce((a, b) => a + b, 0);
    const avgMonthly = Math.round(sum / items.length);
    const avgAreaM2 = areas.length > 0 ? Math.round(sumArea / areas.length) : 0;
    const avgPerM2 =
      sumArea > 0
        ? Math.round(items.reduce((a, p) => a + p.totalMonthly, 0) / sumArea)
        : 0;
    const first = items[0]!;
    rows.push({
      key,
      cityCode: first.cityCode,
      neighborhood: first.neighborhood,
      count: items.length,
      avgMonthly,
      medianMonthly: medianOf(prices),
      minMonthly: prices[0] ?? 0,
      maxMonthly: prices[prices.length - 1] ?? 0,
      avgPerM2,
      avgAreaM2,
    });
  }
  return rows;
}
