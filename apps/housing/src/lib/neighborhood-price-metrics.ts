export interface PriceMetricInput {
  cityCode: string;
  neighborhood: string;
  totalMonthly: number;
  areaM2: number;
  rent?: number;
  condoFee?: number;
  iptu?: number;
  finalScore?: number;
  commuteMinutes?: number | null;
  furnitureTier?: string | null;
  furnished?: boolean | null;
  parkingSpaces?: number;
  bedrooms?: number;
}

export interface NeighborhoodPriceMetric {
  key: string;
  cityCode: string;
  neighborhood: string;
  count: number;
  avgMonthly: number;
  medianMonthly: number;
  p25Monthly?: number;
  p75Monthly?: number;
  minMonthly: number;
  maxMonthly: number;
  avgPerM2: number;
  medianPerM2?: number;
  avgAreaM2: number;
  avgRent?: number;
  avgCondoFee?: number;
  avgIptu?: number;
  condoPct?: number;
  avgScore?: number | null;
  avgCommuteMinutes?: number | null;
  unfurnishedPct?: number | null;
  withParkingPct?: number | null;
  avgBedrooms?: number | null;
}

function medianOf(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

function percentileOf(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return Math.round(sorted[lo]!);
  return Math.round(sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (idx - lo));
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
    const perM2Values = items
      .filter((p) => p.areaM2 > 0)
      .map((p) => p.totalMonthly / p.areaM2)
      .sort((a, b) => a - b);
    const avgMonthly = Math.round(sum / items.length);
    const avgAreaM2 = areas.length > 0 ? Math.round(sumArea / areas.length) : 0;
    const avgPerM2 =
      sumArea > 0
        ? Math.round(items.reduce((a, p) => a + p.totalMonthly, 0) / sumArea)
        : 0;

    const rents = items.map((p) => p.rent).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const condos = items.map((p) => p.condoFee).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const iptus = items.map((p) => p.iptu).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const scores = items.map((p) => p.finalScore).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const commutes = items.map((p) => p.commuteMinutes).filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0);
    const parkingList = items.map((p) => p.parkingSpaces).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const bedroomsList = items.map((p) => p.bedrooms).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const furnitureKnown = items.filter((p) => p.furnitureTier != null || p.furnished != null);
    const unfurnishedCount = furnitureKnown.filter(
      (p) => p.furnitureTier === "UNFURNISHED" || (p.furnitureTier == null && p.furnished === false),
    ).length;

    const avgRent = rents.length > 0 ? Math.round(rents.reduce((a, b) => a + b, 0) / rents.length) : undefined;
    const avgCondoFee = condos.length > 0 ? Math.round(condos.reduce((a, b) => a + b, 0) / condos.length) : undefined;
    const avgIptu = iptus.length > 0 ? Math.round(iptus.reduce((a, b) => a + b, 0) / iptus.length) : undefined;
    const condoPct = avgCondoFee !== undefined && avgMonthly > 0 ? Math.round((avgCondoFee / avgMonthly) * 100) : undefined;
    const avgScore = scores.length > 0 ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)) : null;
    const avgCommuteMinutes = commutes.length > 0 ? Math.round(commutes.reduce((a, b) => a + b, 0) / commutes.length) : null;
    const withParkingPct = parkingList.length > 0 ? Math.round((parkingList.filter((v) => v >= 1).length / parkingList.length) * 100) : null;
    const avgBedrooms = bedroomsList.length > 0 ? Number((bedroomsList.reduce((a, b) => a + b, 0) / bedroomsList.length).toFixed(1)) : null;
    const unfurnishedPct = furnitureKnown.length > 0 ? Math.round((unfurnishedCount / furnitureKnown.length) * 100) : null;

    const first = items[0]!;
    rows.push({
      key,
      cityCode: first.cityCode,
      neighborhood: first.neighborhood,
      count: items.length,
      avgMonthly,
      medianMonthly: medianOf(prices),
      p25Monthly: percentileOf(prices, 0.25),
      p75Monthly: percentileOf(prices, 0.75),
      minMonthly: prices[0] ?? 0,
      maxMonthly: prices[prices.length - 1] ?? 0,
      avgPerM2,
      medianPerM2: medianOf(perM2Values),
      avgAreaM2,
      avgRent,
      avgCondoFee,
      avgIptu,
      condoPct,
      avgScore,
      avgCommuteMinutes,
      unfurnishedPct,
      withParkingPct,
      avgBedrooms,
    });
  }
  return rows;
}
