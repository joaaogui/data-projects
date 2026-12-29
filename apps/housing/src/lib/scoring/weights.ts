import type { ScoringWeights } from "@/types/housing";

export const DEFAULT_WEIGHTS: ScoringWeights = {
  urbanBreathingWeight: 3.5,
  commuteLogisticsWeight: 2.0,
  safetyCarWeight: 3.0,
  neighborhoodMultiplier: 6.5,
  modernityMultiplier: 0.85,
  nuancesMultiplier: 1.0,
  minModernityScore: 60,
  budgetIdeal: 4500,
  budgetMax: 5000,
  budgetHardCap: 6500,
  budgetWeight: 1.0,
  unfurnishedBonus: 15,
  furnishedPenalty: -22,
  parkingBonus1: 5,
  parkingBonus2: 8,
  requireParking: true,
  penalizeMegaCondo: true,
  minAreaM2: 35,
  maxAreaM2: 95,
  sweetSpotMinM2: 45,
  sweetSpotMaxM2: 72,
};

const WEIGHT_NUMERIC_BOUNDS: Record<
  Exclude<keyof ScoringWeights, "requireParking" | "penalizeMegaCondo">,
  { min: number; max: number }
> = {
  urbanBreathingWeight: { min: 0, max: 5 },
  commuteLogisticsWeight: { min: 0, max: 5 },
  safetyCarWeight: { min: 0, max: 5 },
  neighborhoodMultiplier: { min: 0, max: 15 },
  modernityMultiplier: { min: 0, max: 3 },
  nuancesMultiplier: { min: 0, max: 5 },
  minModernityScore: { min: 0, max: 100 },
  budgetIdeal: { min: 1500, max: 15000 },
  budgetMax: { min: 1500, max: 20000 },
  budgetHardCap: { min: 1500, max: 25000 },
  budgetWeight: { min: 0, max: 5 },
  unfurnishedBonus: { min: -50, max: 50 },
  furnishedPenalty: { min: -80, max: 20 },
  parkingBonus1: { min: -30, max: 40 },
  parkingBonus2: { min: -30, max: 50 },
  minAreaM2: { min: 20, max: 200 },
  maxAreaM2: { min: 25, max: 300 },
  sweetSpotMinM2: { min: 20, max: 250 },
  sweetSpotMaxM2: { min: 25, max: 300 },
};

export function sanitizeAndMigrateWeights(
  rawWeights: unknown,
  schemaVersion?: number,
): ScoringWeights {
  if (
    !rawWeights ||
    typeof rawWeights !== "object" ||
    Array.isArray(rawWeights)
  ) {
    return { ...DEFAULT_WEIGHTS };
  }

  const obj = rawWeights as Record<string, unknown>;
  const isV2 = schemaVersion === 2 || obj.schemaVersion === 2;

  const sanitizeNum = <
    K extends Exclude<
      keyof ScoringWeights,
      "requireParking" | "penalizeMegaCondo"
    >,
  >(
    key: K,
  ): number => {
    const val = obj[key];
    if (typeof val !== "number" || !Number.isFinite(val)) {
      return DEFAULT_WEIGHTS[key];
    }
    const bounds = WEIGHT_NUMERIC_BOUNDS[key];
    return Math.min(bounds.max, Math.max(bounds.min, val));
  };

  const result: ScoringWeights = {
    urbanBreathingWeight: sanitizeNum("urbanBreathingWeight"),
    commuteLogisticsWeight: sanitizeNum("commuteLogisticsWeight"),
    safetyCarWeight: sanitizeNum("safetyCarWeight"),
    neighborhoodMultiplier: sanitizeNum("neighborhoodMultiplier"),
    modernityMultiplier: sanitizeNum("modernityMultiplier"),
    nuancesMultiplier: sanitizeNum("nuancesMultiplier"),
    minModernityScore: sanitizeNum("minModernityScore"),
    budgetIdeal: sanitizeNum("budgetIdeal"),
    budgetMax: sanitizeNum("budgetMax"),
    budgetHardCap: sanitizeNum("budgetHardCap"),
    budgetWeight: sanitizeNum("budgetWeight"),
    unfurnishedBonus: sanitizeNum("unfurnishedBonus"),
    furnishedPenalty: sanitizeNum("furnishedPenalty"),
    parkingBonus1: sanitizeNum("parkingBonus1"),
    parkingBonus2: sanitizeNum("parkingBonus2"),
    requireParking:
      typeof obj.requireParking === "boolean"
        ? obj.requireParking
        : DEFAULT_WEIGHTS.requireParking,
    penalizeMegaCondo:
      typeof obj.penalizeMegaCondo === "boolean"
        ? obj.penalizeMegaCondo
        : DEFAULT_WEIGHTS.penalizeMegaCondo,
    minAreaM2: sanitizeNum("minAreaM2"),
    maxAreaM2: sanitizeNum("maxAreaM2"),
    sweetSpotMinM2: sanitizeNum("sweetSpotMinM2"),
    sweetSpotMaxM2: sanitizeNum("sweetSpotMaxM2"),
  };

  if (!isV2) {
    if (result.furnishedPenalty === -5) result.furnishedPenalty = -22;
    if (result.urbanBreathingWeight === 1) result.urbanBreathingWeight = 2;
    if (Math.abs(result.modernityMultiplier - 0.65) < 1e-6) {
      result.modernityMultiplier = 0.85;
    }
    if (result.sweetSpotMinM2 === 48) result.sweetSpotMinM2 = 50;
    if (result.sweetSpotMaxM2 === 68) result.sweetSpotMaxM2 = 72;
    if (result.minAreaM2 === 40 || result.minAreaM2 === 45) {
      result.minAreaM2 = 35;
    }
  }

  if (result.maxAreaM2 < result.minAreaM2) {
    result.maxAreaM2 = result.minAreaM2;
  }
  result.sweetSpotMinM2 = Math.min(
    result.maxAreaM2,
    Math.max(result.minAreaM2, result.sweetSpotMinM2),
  );
  result.sweetSpotMaxM2 = Math.min(
    result.maxAreaM2,
    Math.max(result.sweetSpotMinM2, result.sweetSpotMaxM2),
  );

  if (result.budgetMax < result.budgetIdeal) {
    result.budgetMax = result.budgetIdeal;
  }
  if (result.budgetHardCap < result.budgetMax) {
    result.budgetHardCap = result.budgetMax;
  }

  return result;
}

export const BUILTIN_PRESETS: {
  id: string;
  name: string;
  description: string;
  weights: ScoringWeights;
}[] = [
  {
    id: "perfeito",
    name: "✨ Perfeito (AC · Andar Alto · ≤ R$ 4.500 · ≤ 25 min · Seguro)",
    description:
      "Assinala os filtros ideais (Ar-condicionado, Andar Alto/Cobertura, pacote ≤ R$ 4.500, até 25 min do escritório, Não mobiliado e Sem problemas de segurança) com pesos calibrados para segurança máxima e conforto.",
    weights: {
      ...DEFAULT_WEIGHTS,
      safetyCarWeight: 3.5,
      budgetIdeal: 4200,
      budgetMax: 4500,
      budgetHardCap: 5000,
      unfurnishedBonus: 18,
      furnishedPenalty: -28,
    },
  },
  {
    id: "balanced-original",
    name: "Equilíbrio Original (Padrão)",
    description:
      "Pesos calibrados: Vida urbana (3.5x) e Segurança (3.0x) como fatores dominantes, Deslocamento (2.0x).",
    weights: DEFAULT_WEIGHTS,
  },
  {
    id: "anti-velharia-max",
    name: "Foco Anti-Velharia Máximo",
    description:
      "Aumenta o peso do Score de Modernidade (1.1x) para favorecer prédios novos ou reformados, mantendo rigor em segurança.",
    weights: {
      ...DEFAULT_WEIGHTS,
      modernityMultiplier: 1.1,
      minModernityScore: 72,
      neighborhoodMultiplier: 5.0,
    },
  },
  {
    id: "nuances-conforto-max",
    name: "Nuances: Luz, Vista, Silêncio & Parques",
    description:
      "Dobra o peso das nuances individuais do imóvel (Sol da manhã, Vista livre, Rua silenciosa, Andar alto, Vaga livre e Parque próximo).",
    weights: {
      ...DEFAULT_WEIGHTS,
      nuancesMultiplier: 2.0,
      urbanBreathingWeight: 1.8,
      penalizeMegaCondo: true,
    },
  },
  {
    id: "logistica-nubank",
    name: "Logística Curta Nubank",
    description:
      "Prioriza tempo mínimo até o escritório sem abrir mão da trava de segurança na rua.",
    weights: {
      ...DEFAULT_WEIGHTS,
      commuteLogisticsWeight: 2.0,
      urbanBreathingWeight: 0.9,
      neighborhoodMultiplier: 7.0,
    },
  },
  {
    id: "economia-4k",
    name: "Economia Estrita (Até R$ 4.200)",
    description:
      "Trava o teto ideal em R$ 3.800 e limite máximo em R$ 4.200, dobrando o prêmio para imóveis econômicos.",
    weights: {
      ...DEFAULT_WEIGHTS,
      budgetIdeal: 3800,
      budgetMax: 4200,
      budgetHardCap: 4400,
      budgetWeight: 1.8,
    },
  },
];

export const WEIGHT_PRESETS = BUILTIN_PRESETS;
