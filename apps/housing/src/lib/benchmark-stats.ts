import type { CityHubCode, EvaluatedProperty } from "@/types/housing";
import { normalizeNeighborhoodKey, classifyFurnitureTier } from "@/lib/scoring-engine";

export const STRICT_TOP_20_NEIGHBORHOODS_BY_CITY: Record<
  CityHubCode,
  ReadonlySet<string>
> = {
  BH: new Set([
    "lourdes",
    "funcionários",
    "funcionarios",
    "savassi",
    "santo agostinho",
    "sion",
    "santa efigênia",
    "santa efigenia",
    "vila da serra",
  ]),
  CP: new Set([
    "taquaral",
    "parque taquaral",
    "bosque",
    "jd. guanabara",
    "jardim guanabara",
    "guanabara",
    "nova campinas",
    "jd. chapadão",
    "jd. chapadao",
    "jardim chapadão",
    "jardim chapadao",
  ]),
  SP: new Set([
    "moema",
    "indianópolis",
    "indianopolis",
    "jardim paulista",
    "pinheiros",
    "alto de pinheiros",
    "sumaré",
    "sumare",
    "vila mariana",
  ]),
  RJ: new Set([
    "flamengo",
    "leme",
    "botafogo",
    "botafogo (orla)",
    "laranjeiras",
    "humaitá",
    "humaita",
    "ipanema",
    "leblon",
    "lagoa",
    "jardim botânico",
    "jardim botanico",
    "gavea",
    "gávea",
    "urca",
  ]),
  BSB: new Set([
    "águas claras",
    "aguas claras",
    "norte (águas claras)",
    "norte (aguas claras)",
    "sul (águas claras)",
    "sul (aguas claras)",
    "águas claras norte",
    "águas claras sul",
  ]),
};

const DEEP_WEST_BARRA_EXCLUSION_RE =
  /\b(barra ol[ií]mpica|estrada dos bandeirantes|shopping metropolitano|curicica|jacarepagu[aá]|recreio|riocentro|abelardo bueno|salvador allende|ad[ií]lio de oliveira|alfredo ceschiatti|franco zampari|m[aá]rio covas|jos[eé] wilker|besserman vianna|jos[eé] alencar|aroazes|c[eé]sar lattes|paulo moura|paulo viann?a|alfredo balthazar|jaime poggi|clementina de jesus|sylvio da rocha pollis)\b/i;

export function isStrictlyInTop20Neighborhoods(
  prop: Pick<
    EvaluatedProperty,
    "cityCode" | "neighborhood" | "street" | "title" | "description"
  >,
): boolean {
  const allowedSet = STRICT_TOP_20_NEIGHBORHOODS_BY_CITY[prop.cityCode];
  if (!allowedSet) return false;

  const rawNb = (prop.neighborhood ?? "").trim().toLowerCase();
  const normNb = normalizeNeighborhoodKey(
    prop.neighborhood ?? "",
    prop.cityCode,
  ).toLowerCase();

  if (!allowedSet.has(rawNb) && !allowedSet.has(normNb)) {
    return false;
  }

  // In RJ, if the portal labeled the listing as "Barra da Tijuca" or "Jd. Oceânico",
  // reject sub-areas that are actually Barra Olímpica, Curicica, Jacarepaguá, or Recreio.
  if (prop.cityCode === "RJ" && normNb === "jd. oceânico") {
    const fullLocationText = `${prop.neighborhood ?? ""} ${prop.street ?? ""} ${prop.title ?? ""} ${prop.description ?? ""}`;
    if (DEEP_WEST_BARRA_EXCLUSION_RE.test(fullLocationText)) {
      return false;
    }
  }

  return true;
}

export interface BenchmarkCityComparison {
  code: CityHubCode;
  label: string;
  cohortCount: number;
  totalEligible: number;
  medianMonthly: number | null;
  medianPm2: number | null;
  medianScore: number | null;
  upTo4200Count: number;
}

export function buildBenchmarkStats(evaluatedProperties: EvaluatedProperty[]) {
  const medianOf = (nums: number[], decimals = 0): number => {
    if (nums.length === 0) return 0;
    const sorted = [...nums].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const raw =
      sorted.length % 2 === 0
        ? (sorted[mid - 1]! + sorted[mid]!) / 2
        : sorted[mid]!;
    const factor = 10 ** decimals;
    return Math.round(raw * factor) / factor;
  };

  const activeEligibleByCity = (code: CityHubCode, strictTop20 = false) =>
    evaluatedProperties.filter(
      (p) =>
        p.cityCode === code &&
        p.isActive !== false &&
        p.eligible &&
        (!strictTop20 || isStrictlyInTop20Neighborhoods(p)),
    );

  const bsbAllActive = evaluatedProperties.filter(
    (p) => p.cityCode === "BSB" && p.isActive !== false,
  );
  const bsbEligible = activeEligibleByCity("BSB", false);
  const bsbModernHigh = bsbEligible.filter(
    (p) =>
      p.modernityScore >= 72 &&
      p.parkingSpaces >= 1 &&
      p.areaM2 >= 48 &&
      p.areaM2 <= 75,
  );

  const countUpTo3400 = bsbEligible.filter(
    (p) => p.totalMonthly <= 3400,
  ).length;
  const countModernUpTo3400 = bsbModernHigh.filter(
    (p) => p.totalMonthly <= 3400,
  ).length;
  const countUpTo4000 = bsbEligible.filter(
    (p) => p.totalMonthly <= 4000,
  ).length;
  const countUpTo4500 = bsbEligible.filter(
    (p) => p.totalMonthly <= 4500,
  ).length;

  const bsbMedianMonthly = medianOf(bsbEligible.map((p) => p.totalMonthly));
  const bsbModernMedianMonthly = medianOf(
    (bsbModernHigh.length > 0 ? bsbModernHigh : bsbEligible).map(
      (p) => p.totalMonthly,
    ),
  );
  const bsbMedianPm2 = medianOf(
    bsbEligible.map((p) => p.totalMonthly / Math.max(1, p.areaM2)),
  );

  const cityComparisons: BenchmarkCityComparison[] = (
    [
      {
        code: "BSB" as const,
        label: "Águas Claras (Norte & Sul)",
        neighborhoods: [
          "águas claras",
          "sul (águas claras)",
          "norte (águas claras)",
          "águas claras norte",
          "águas claras sul",
        ],
      },
      {
        code: "CP" as const,
        label: "CP — Taquaral / Bosque / Guanabara",
        neighborhoods: [
          "taquaral",
          "bosque",
          "jd. guanabara",
          "nova campinas",
          "jd. chapadão",
        ],
      },
      {
        code: "BH" as const,
        label: "BH — Funcionários / Sion / S. Agostinho / S. Efigênia / Lourdes",
        neighborhoods: [
          "funcionários",
          "sion",
          "santo agostinho",
          "santa efigênia",
          "lourdes",
        ],
      },
      {
        code: "RJ" as const,
        label: "RJ — Zona Sul: Flamengo / Leme / Botafogo",
        neighborhoods: [
          "flamengo",
          "leme",
          "botafogo",
          "botafogo (orla)",
        ],
      },
      {
        code: "SP" as const,
        label: "SP — Moema / V. Mariana / Jd. Paulista / Pinheiros",
        neighborhoods: [
          "moema",
          "vila mariana",
          "jardim paulista",
          "pinheiros",
        ],
      },
    ]
  )
    // SP is hidden by default: only compare against it while its listings are enabled.
    .filter(
      (spec) =>
        spec.code !== "SP" || evaluatedProperties.some((p) => p.cityCode === "SP"),
    )
    .map((spec) => {
    const allowedNbs = new Set(spec.neighborhoods);
    const items = evaluatedProperties.filter((p) => {
      if (p.cityCode !== spec.code || p.isActive === false) return false;
      if (!isStrictlyInTop20Neighborhoods(p)) return false;
      const tier = p.furnitureTier ?? classifyFurnitureTier(p);
      if (tier === "FULLY_FURNISHED") return false;
      if (p.areaM2 < 45 || p.areaM2 > 72) return false;
      if (p.totalMonthly > 5500) return false;
      if (p.totalMonthly / Math.max(1, p.areaM2) < 42) return false;
      const normNb = normalizeNeighborhoodKey(
        p.neighborhood ?? "",
        spec.code,
      ).toLowerCase();
      return allowedNbs.has(normNb);
    });

    const cohortCount = items.length;
    const isEmpty = cohortCount === 0;

    const byNb = new Map<string, EvaluatedProperty[]>();
    for (const p of items) {
      const k = normalizeNeighborhoodKey(
        p.neighborhood ?? "",
        spec.code,
      ).toLowerCase();
      const prev = byNb.get(k);
      if (prev) {
        prev.push(p);
      } else {
        byNb.set(k, [p]);
      }
    }

    const nbMonthlies: number[] = [];
    const nbPm2s: number[] = [];
    const nbScores: number[] = [];
    for (const [, list] of byNb.entries()) {
      const qaList = list.filter((p) => p.provider === "quintoandar");
      const nonQaList = list.filter((p) => p.provider !== "quintoandar");
      let rep = list;
      if (qaList.length >= 9 && nonQaList.length >= 9) {
        const qaMed = medianOf(qaList.map((p) => p.totalMonthly), 0);
        const nonQaMed = medianOf(nonQaList.map((p) => p.totalMonthly), 0);
        if (nonQaMed < qaMed * 0.89) {
          rep = qaList;
        }
      }
      nbMonthlies.push(medianOf(rep.map((p) => p.totalMonthly), 0));
      nbPm2s.push(
        medianOf(
          rep.map((p) => Math.round(p.totalMonthly / Math.max(1, p.areaM2))),
          0,
        ),
      );
      nbScores.push(medianOf(rep.map((p) => p.finalScore), 1));
    }

    const medianMonthly = isEmpty ? null : medianOf(nbMonthlies, 0);
    const medianPm2 = isEmpty ? null : medianOf(nbPm2s, 0);
    const medianScore = isEmpty ? null : medianOf(nbScores, 1);

    return {
      code: spec.code,
      label: spec.label,
      cohortCount,
      totalEligible: cohortCount,
      medianMonthly,
      medianPm2,
      medianScore,
      upTo4200Count: items.filter((p) => p.totalMonthly <= 4200).length,
    };
  });

  return {
    totalScrapedBsb: bsbAllActive.length,
    totalEligibleBsb: bsbEligible.length,
    countUpTo3400,
    countModernUpTo3400,
    countUpTo4000,
    countUpTo4500,
    bsbMedianMonthly,
    bsbModernMedianMonthly,
    bsbMedianPm2,
    contractGapReais: Math.max(0, bsbModernMedianMonthly - 3400),
    contractGapPct:
      bsbModernMedianMonthly > 0
        ? Math.round(((bsbModernMedianMonthly - 3400) / 3400) * 100)
        : 0,
    cityComparisons,
  };
}
