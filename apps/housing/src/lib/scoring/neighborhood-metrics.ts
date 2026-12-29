import type {
  CityHubCode,
  ComputedNeighborhood,
  NeighborhoodEntry,
  ScoringWeights,
} from "@/types/housing";
import {
  URBAN_BREATHING_BONUS_FROM,
  URBAN_BREATHING_BONUS_FULL_AT,
  URBAN_BREATHING_CALIBRATION_CAP_BELOW,
  URBAN_BREATHING_MAX_BONUS,
  URBAN_BREATHING_PENALTY_PER_POINT,
} from "@/lib/urban-breathing";

export interface NeighborhoodSafetyMetrics {
  cityCode: CityHubCode;
  commute: string;
  urbanBreathing: number;
  commuteLogistics: number;
  buildingStock: number;
  budgetFit: number;
  safetyCar: number;
}

export const NEIGHBORHOOD_SAFETY_AND_METRICS: Record<
  string,
  NeighborhoodSafetyMetrics
> = {
  // === RJ (Rio de Janeiro & Niterói) ===
  // Truly safe / high street walkability (safetyCar: 8.3–9.2)
  "RJ:Urca": { cityCode: "RJ", commute: "15-20 min do Nubank", urbanBreathing: 7.1, commuteLogistics: 7.8, buildingStock: 5.8, budgetFit: 5.5, safetyCar: 9.2 },
  "RJ:Leblon": { cityCode: "RJ", commute: "25-35 min do Nubank", urbanBreathing: 9.5, commuteLogistics: 6.5, buildingStock: 6.2, budgetFit: 4.5, safetyCar: 8.9 },
  "RJ:Ipanema": { cityCode: "RJ", commute: "25-30 min do Nubank", urbanBreathing: 9.4, commuteLogistics: 6.8, buildingStock: 6.0, budgetFit: 4.8, safetyCar: 8.7 },
  "RJ:Jardim Botânico": { cityCode: "RJ", commute: "20-30 min do Nubank via Rebouças", urbanBreathing: 7.5, commuteLogistics: 7.2, buildingStock: 6.2, budgetFit: 5.2, safetyCar: 8.6 },
  "RJ:Gávea": { cityCode: "RJ", commute: "25-35 min do Nubank via Rebouças", urbanBreathing: 9.3, commuteLogistics: 6.8, buildingStock: 6.0, budgetFit: 5.2, safetyCar: 8.6 },
  "RJ:Lagoa": { cityCode: "RJ", commute: "20-28 min do Nubank via Rebouças", urbanBreathing: 7.7, commuteLogistics: 7.2, buildingStock: 6.5, budgetFit: 5.2, safetyCar: 8.6 },
  "RJ:Arpoador": { cityCode: "RJ", commute: "25-30 min do Nubank", urbanBreathing: 6.7, commuteLogistics: 6.8, buildingStock: 5.8, budgetFit: 5.0, safetyCar: 8.5 },
  "RJ:Icaraí": { cityCode: "RJ", commute: "35-45 min do Nubank via Ponte", urbanBreathing: 8.6, commuteLogistics: 5.8, buildingStock: 8.4, budgetFit: 8.2, safetyCar: 8.3 },
  "RJ:Jd. Oceânico": { cityCode: "RJ", commute: "60-90 min do Nubank", urbanBreathing: 9.4, commuteLogistics: 2.5, buildingStock: 8.8, budgetFit: 7.5, safetyCar: 8.0 },
  "RJ:Jardim Oceânico": { cityCode: "RJ", commute: "60-90 min do Nubank", urbanBreathing: 9.4, commuteLogistics: 2.5, buildingStock: 8.8, budgetFit: 7.5, safetyCar: 8.0 },
  "RJ:Jardim Oceanico": { cityCode: "RJ", commute: "60-90 min do Nubank", urbanBreathing: 9.4, commuteLogistics: 2.5, buildingStock: 8.8, budgetFit: 7.5, safetyCar: 8.0 },
  "RJ:Barra da Tijuca": { cityCode: "RJ", commute: "60-90 min do Nubank", urbanBreathing: 9.4, commuteLogistics: 2.5, buildingStock: 8.8, budgetFit: 7.5, safetyCar: 8.0 },
  // Moderate-good Zona Sul / Niterói (safetyCar: 7.0–8.3)
  "RJ:Laranjeiras": { cityCode: "RJ", commute: "15-20 min do Nubank", urbanBreathing: 6.0, commuteLogistics: 8.5, buildingStock: 7.5, budgetFit: 7.8, safetyCar: 8.3 },
  "RJ:Humaitá": { cityCode: "RJ", commute: "20 min do Nubank via Túnel Rebouças", urbanBreathing: 6.8, commuteLogistics: 8.2, buildingStock: 7.2, budgetFit: 7.0, safetyCar: 8.2 },
  "RJ:Flamengo": { cityCode: "RJ", commute: "15 min do Nubank (Porto Maravilha)", urbanBreathing: 7.0, commuteLogistics: 9.2, buildingStock: 6.8, budgetFit: 6.8, safetyCar: 8.1 },
  "RJ:Botafogo": { cityCode: "RJ", commute: "10-15 min do Nubank (Porto Maravilha)", urbanBreathing: 7.1, commuteLogistics: 9.0, buildingStock: 7.6, budgetFit: 7.2, safetyCar: 8.0 },
  "RJ:Botafogo (Orla)": { cityCode: "RJ", commute: "10-15 min do Nubank (Porto Maravilha)", urbanBreathing: 7.1, commuteLogistics: 9.0, buildingStock: 7.6, budgetFit: 7.2, safetyCar: 8.0 },
  "RJ:Leme": { cityCode: "RJ", commute: "20-25 min do Nubank", urbanBreathing: 6.9, commuteLogistics: 8.0, buildingStock: 5.5, budgetFit: 6.2, safetyCar: 7.8 },
  "RJ:Ingá": { cityCode: "RJ", commute: "30-40 min do Nubank via Ponte", urbanBreathing: 8.0, commuteLogistics: 6.0, buildingStock: 7.8, budgetFit: 8.2, safetyCar: 7.8 },
  "RJ:Santa Rosa": { cityCode: "RJ", commute: "35-45 min do Nubank via Ponte", urbanBreathing: 7.8, commuteLogistics: 5.6, buildingStock: 8.2, budgetFit: 8.4, safetyCar: 7.6 },
  "RJ:São Domingos": { cityCode: "RJ", commute: "30-35 min do Nubank via Ponte", urbanBreathing: 7.8, commuteLogistics: 6.0, buildingStock: 7.5, budgetFit: 8.0, safetyCar: 7.6 },
  "RJ:Cosme Velho": { cityCode: "RJ", commute: "18-22 min do Nubank", urbanBreathing: 8.2, commuteLogistics: 7.8, buildingStock: 5.8, budgetFit: 6.8, safetyCar: 7.5 },
  "RJ:Copacabana": { cityCode: "RJ", commute: "20-25 min do Nubank", urbanBreathing: 7.5, commuteLogistics: 7.8, buildingStock: 5.5, budgetFit: 6.2, safetyCar: 7.0 },
  // Transition / Center-South (safetyCar: 5.6–6.4)
  "RJ:Catete": { cityCode: "RJ", commute: "10-12 min do Nubank (Porto Maravilha)", urbanBreathing: 7.2, commuteLogistics: 9.2, buildingStock: 5.8, budgetFit: 7.4, safetyCar: 6.3 },
  "RJ:Glória": { cityCode: "RJ", commute: "8-10 min do Nubank (Porto Maravilha)", urbanBreathing: 8.2, commuteLogistics: 9.4, buildingStock: 5.8, budgetFit: 7.2, safetyCar: 6.0 },
  "RJ:Santa Teresa": { cityCode: "RJ", commute: "12-18 min do Nubank", urbanBreathing: 7.8, commuteLogistics: 8.0, buildingStock: 5.0, budgetFit: 7.2, safetyCar: 5.6 },
  // High street insecurity / "sair do condomínio já exige alerta máximo" (safetyCar: 3.5–5.2)
  "RJ:Tijuca": { cityCode: "RJ", commute: "20-30 min do Nubank (Porto Maravilha)", urbanBreathing: 6.5, commuteLogistics: 8.0, buildingStock: 7.2, budgetFit: 8.8, safetyCar: 4.8 },
  "RJ:Tijuca (Pç Uruguai)": { cityCode: "RJ", commute: "20-30 min do Nubank (Porto Maravilha)", urbanBreathing: 6.5, commuteLogistics: 8.0, buildingStock: 7.2, budgetFit: 8.8, safetyCar: 4.8 },
  "RJ:Grajaú": { cityCode: "RJ", commute: "25-35 min do Nubank", urbanBreathing: 7.2, commuteLogistics: 7.2, buildingStock: 6.5, budgetFit: 8.5, safetyCar: 4.8 },
  "RJ:Grajau": { cityCode: "RJ", commute: "25-35 min do Nubank", urbanBreathing: 7.2, commuteLogistics: 7.2, buildingStock: 6.5, budgetFit: 8.5, safetyCar: 4.8 },
  "RJ:Saúde": { cityCode: "RJ", commute: "5-8 min do Nubank (Porto Maravilha)", urbanBreathing: 5.5, commuteLogistics: 9.6, buildingStock: 6.5, budgetFit: 8.2, safetyCar: 4.5 },
  "RJ:Fátima": { cityCode: "RJ", commute: "10-12 min do Nubank", urbanBreathing: 5.8, commuteLogistics: 8.8, buildingStock: 5.8, budgetFit: 8.0, safetyCar: 4.5 },
  "RJ:Maracanã": { cityCode: "RJ", commute: "15-25 min do Nubank", urbanBreathing: 6.2, commuteLogistics: 8.2, buildingStock: 6.8, budgetFit: 8.5, safetyCar: 4.2 },
  "RJ:Vila Isabel": { cityCode: "RJ", commute: "20-30 min do Nubank", urbanBreathing: 6.4, commuteLogistics: 7.6, buildingStock: 6.8, budgetFit: 8.6, safetyCar: 4.2 },
  "RJ:Santo Cristo": { cityCode: "RJ", commute: "5 min do Nubank (Porto Maravilha)", urbanBreathing: 5.8, commuteLogistics: 9.8, buildingStock: 8.5, budgetFit: 8.4, safetyCar: 4.2 },
  "RJ:Centro": { cityCode: "RJ", commute: "5-10 min do Nubank (Porto Maravilha)", urbanBreathing: 5.0, commuteLogistics: 9.5, buildingStock: 6.5, budgetFit: 8.2, safetyCar: 4.2 },
  "RJ:Andaraí": { cityCode: "RJ", commute: "25-35 min do Nubank", urbanBreathing: 6.0, commuteLogistics: 7.4, buildingStock: 6.5, budgetFit: 8.6, safetyCar: 4.0 },
  "RJ:Cidade Nova": { cityCode: "RJ", commute: "8-12 min do Nubank", urbanBreathing: 5.2, commuteLogistics: 9.2, buildingStock: 6.5, budgetFit: 8.4, safetyCar: 4.0 },
  "RJ:Gamboa": { cityCode: "RJ", commute: "5 min do Nubank (Porto Maravilha)", urbanBreathing: 5.4, commuteLogistics: 9.6, buildingStock: 7.0, budgetFit: 8.4, safetyCar: 4.0 },
  "RJ:Lapa": { cityCode: "RJ", commute: "8-12 min do Nubank", urbanBreathing: 5.2, commuteLogistics: 9.2, buildingStock: 5.8, budgetFit: 8.0, safetyCar: 4.0 },
  "RJ:Rio Comprido": { cityCode: "RJ", commute: "10-15 min do Nubank", urbanBreathing: 5.5, commuteLogistics: 8.8, buildingStock: 6.5, budgetFit: 8.5, safetyCar: 3.8 },
  "RJ:Catumbi": { cityCode: "RJ", commute: "10-12 min do Nubank", urbanBreathing: 5.2, commuteLogistics: 8.8, buildingStock: 5.8, budgetFit: 8.4, safetyCar: 3.8 },
  "RJ:São Cristóvão": { cityCode: "RJ", commute: "10-15 min do Nubank", urbanBreathing: 5.5, commuteLogistics: 8.8, buildingStock: 6.2, budgetFit: 8.5, safetyCar: 3.8 },
  "RJ:Praça da Bandeira": { cityCode: "RJ", commute: "10-15 min do Nubank", urbanBreathing: 5.2, commuteLogistics: 8.8, buildingStock: 6.0, budgetFit: 8.5, safetyCar: 3.8 },
  "RJ:Estácio": { cityCode: "RJ", commute: "10-15 min do Nubank", urbanBreathing: 5.2, commuteLogistics: 8.8, buildingStock: 6.0, budgetFit: 8.5, safetyCar: 3.5 },

  // === BH (Belo Horizonte & Nova Lima) ===
  // Commute to Terraço Jardim (Av. Paulo Camilo Pena 432, Belvedere), from each neighbourhood centre in geocoding.ts:
  // OSRM driving km + free-flow min (2026-10-19); peak = max(free-flow × 2.1, km × 3.5) + 8 min from Buritis (single-exit
  // queue, BHTrans) + 8 min when the route crosses the Trevo do BH Shopping (BR-356 × Raja Gabaglia × N. Sra. do Carmo).
  // 2.1× and 3.5 min/km: TomTom Traffic Index 2025 (35 min 5 s per 10 km at morning rush, ~2× night) / CNT 2024; the two
  // +8 min are calibrated on press reports of those bottlenecks, not measured. Label "free-flow–peak" with peak ceiled to 5.
  // commuteLogistics from peak minutes: ≤15 → 9.5 + 0.05/min under 15 (max 9.8); 15–50 → 9.5 − 0.1/min; >50 → 6.0 − 0.1/min (min 2.5).
  // Truly safe Zona Sul / Nova Lima (safetyCar: 8.0–9.6)
  "BH:Lourdes": { cityCode: "BH", commute: "11-25 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 7.0, commuteLogistics: 8.5, buildingStock: 9.5, budgetFit: 9.0, safetyCar: 9.6 },
  "BH:Funcionários": { cityCode: "BH", commute: "9-25 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 7.6, commuteLogistics: 9.0, buildingStock: 8.8, budgetFit: 9.2, safetyCar: 8.3 },
  "BH:Belvedere": { cityCode: "BH", commute: "5-10 min do Nubank (mesmo bairro)", urbanBreathing: 6.4, commuteLogistics: 9.8, buildingStock: 6.0, budgetFit: 5.5, safetyCar: 9.0 },
  "BH:Vale do Sereno": { cityCode: "BH", commute: "7-15 min do Nubank (vizinho ao Belvedere)", urbanBreathing: 6.7, commuteLogistics: 9.5, buildingStock: 8.8, budgetFit: 7.6, safetyCar: 9.0 },
  "BH:Santo Agostinho": { cityCode: "BH", commute: "11-35 min do Nubank (via Raja Gabaglia + Trevo do BH Shopping)", urbanBreathing: 7.1, commuteLogistics: 7.6, buildingStock: 8.6, budgetFit: 8.4, safetyCar: 8.9 },
  "BH:Anchieta": { cityCode: "BH", commute: "9-20 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 6.6, commuteLogistics: 9.0, buildingStock: 8.2, budgetFit: 8.0, safetyCar: 8.9 },
  "BH:Savassi": { cityCode: "BH", commute: "10-25 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 7.5, commuteLogistics: 8.8, buildingStock: 8.6, budgetFit: 8.6, safetyCar: 8.0 },
  "BH:Sion": { cityCode: "BH", commute: "8-20 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 6.1, commuteLogistics: 9.3, buildingStock: 8.0, budgetFit: 9.2, safetyCar: 8.8 },
  "BH:Carmo": { cityCode: "BH", commute: "8-20 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 6.9, commuteLogistics: 9.3, buildingStock: 8.6, budgetFit: 8.8, safetyCar: 8.8 },
  "BH:Santo Antônio": { cityCode: "BH", commute: "9-25 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 6.4, commuteLogistics: 8.9, buildingStock: 8.5, budgetFit: 8.8, safetyCar: 8.7 },
  "BH:Cruzeiro": { cityCode: "BH", commute: "10-25 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 7.0, commuteLogistics: 8.8, buildingStock: 8.0, budgetFit: 8.2, safetyCar: 8.7 },
  "BH:Vila da Serra": { cityCode: "BH", commute: "6-15 min do Nubank (vizinho ao Belvedere)", urbanBreathing: 6.7, commuteLogistics: 9.7, buildingStock: 8.8, budgetFit: 7.8, safetyCar: 8.7 },
  "BH:Cidade Jardim": { cityCode: "BH", commute: "10-35 min do Nubank (via Raja Gabaglia + Trevo do BH Shopping)", urbanBreathing: 6.5, commuteLogistics: 7.8, buildingStock: 7.5, budgetFit: 8.0, safetyCar: 8.6 },
  "BH:Vila Paris": { cityCode: "BH", commute: "9-30 min do Nubank (via Raja Gabaglia + Trevo do BH Shopping)", urbanBreathing: 6.2, commuteLogistics: 8.1, buildingStock: 8.0, budgetFit: 8.0, safetyCar: 8.6 },
  "BH:Gutierrez": { cityCode: "BH", commute: "10-35 min do Nubank (via Raja Gabaglia + Trevo do BH Shopping)", urbanBreathing: 6.2, commuteLogistics: 7.8, buildingStock: 8.0, budgetFit: 8.2, safetyCar: 8.5 },
  "BH:Mangabeiras": { cityCode: "BH", commute: "11-25 min do Nubank (via Av. dos Bandeirantes)", urbanBreathing: 5.3, commuteLogistics: 8.8, buildingStock: 7.5, budgetFit: 7.5, safetyCar: 8.5 },
  "BH:São Pedro": { cityCode: "BH", commute: "8-20 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 6.9, commuteLogistics: 9.1, buildingStock: 8.0, budgetFit: 8.0, safetyCar: 8.4 },
  "BH:Luxemburgo": { cityCode: "BH", commute: "8-30 min do Nubank (via Raja Gabaglia + Trevo do BH Shopping)", urbanBreathing: 6.0, commuteLogistics: 8.3, buildingStock: 8.2, budgetFit: 8.2, safetyCar: 8.4 },
  "BH:Santa Lúcia": { cityCode: "BH", commute: "6-25 min do Nubank (via BR-356 + Trevo do BH Shopping)", urbanBreathing: 5.9, commuteLogistics: 8.7, buildingStock: 8.0, budgetFit: 8.0, safetyCar: 8.4 },
  "BH:Serra": { cityCode: "BH", commute: "12-30 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 6.1, commuteLogistics: 8.4, buildingStock: 8.0, budgetFit: 8.2, safetyCar: 8.3 },
  "BH:Buritis": { cityCode: "BH", commute: "7-35 min do Nubank (saída única pela Raja Gabaglia + Trevo do BH Shopping)", urbanBreathing: 7.8, commuteLogistics: 8.0, buildingStock: 8.4, budgetFit: 8.8, safetyCar: 8.3 },
  // Transition / Central BH
  "BH:Santa Efigênia": { cityCode: "BH", commute: "12-30 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 6.4, commuteLogistics: 8.3, buildingStock: 9.2, budgetFit: 9.4, safetyCar: 7.8 },
  "BH:Boa Viagem": { cityCode: "BH", commute: "10-25 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 7.6, commuteLogistics: 8.7, buildingStock: 7.5, budgetFit: 8.4, safetyCar: 7.6 },
  "BH:Prado": { cityCode: "BH", commute: "13-40 min do Nubank (via Raja Gabaglia + Trevo do BH Shopping)", urbanBreathing: 7.4, commuteLogistics: 7.2, buildingStock: 7.6, budgetFit: 8.4, safetyCar: 7.5 },
  "BH:Floresta": { cityCode: "BH", commute: "13-30 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 7.0, commuteLogistics: 8.0, buildingStock: 6.8, budgetFit: 8.4, safetyCar: 7.0 },
  "BH:Barro Preto": { cityCode: "BH", commute: "12-30 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 6.8, commuteLogistics: 8.3, buildingStock: 7.0, budgetFit: 8.4, safetyCar: 7.0 },
  "BH:Carlos Prates": { cityCode: "BH", commute: "14-50 min do Nubank (via Raja Gabaglia + Trevo do BH Shopping)", urbanBreathing: 6.4, commuteLogistics: 6.5, buildingStock: 6.8, budgetFit: 8.6, safetyCar: 6.5 },
  "BH:Centro": { cityCode: "BH", commute: "12-30 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 5.5, commuteLogistics: 8.3, buildingStock: 6.8, budgetFit: 8.6, safetyCar: 5.2 },
  "BH:Lagoinha": { cityCode: "BH", commute: "13-35 min do Nubank (via N. Sra. do Carmo)", urbanBreathing: 5.0, commuteLogistics: 7.8, buildingStock: 5.8, budgetFit: 8.6, safetyCar: 4.2 },

  // === CP (Campinas) ===
  "CP:Nova Campinas": { cityCode: "CP", commute: "20-25 min do Nubank (Viracopos)", urbanBreathing: 6.1, commuteLogistics: 8.2, buildingStock: 6.5, budgetFit: 6.2, safetyCar: 9.1 },
  "CP:Gramado": { cityCode: "CP", commute: "25-30 min do Nubank (Viracopos)", urbanBreathing: 8.8, commuteLogistics: 7.4, buildingStock: 7.8, budgetFit: 7.0, safetyCar: 9.0 },
  "CP:Cambuí": { cityCode: "CP", commute: "25-30 min do Nubank (Viracopos)", urbanBreathing: 4.5, commuteLogistics: 7.8, buildingStock: 8.8, budgetFit: 6.5, safetyCar: 8.7 },
  "CP:Taquaral": { cityCode: "CP", commute: "35-40 min do Nubank (Viracopos)", urbanBreathing: 6.2, commuteLogistics: 7.5, buildingStock: 9.2, budgetFit: 9.4, safetyCar: 8.6 },
  "CP:Parque Taquaral": { cityCode: "CP", commute: "35-40 min do Nubank (Viracopos)", urbanBreathing: 6.2, commuteLogistics: 7.5, buildingStock: 9.2, budgetFit: 9.4, safetyCar: 8.6 },
  "CP:Mansões Santo Antônio": { cityCode: "CP", commute: "30-35 min do Nubank (Viracopos)", urbanBreathing: 5.1, commuteLogistics: 7.2, buildingStock: 8.6, budgetFit: 8.6, safetyCar: 8.6 },
  "CP:Jd. Guanabara": { cityCode: "CP", commute: "30-35 min do Nubank (Viracopos)", urbanBreathing: 5.0, commuteLogistics: 8.4, buildingStock: 8.6, budgetFit: 9.0, safetyCar: 8.5 },
  "CP:Jardim Guanabara": { cityCode: "CP", commute: "30-35 min do Nubank (Viracopos)", urbanBreathing: 5.0, commuteLogistics: 8.4, buildingStock: 8.6, budgetFit: 9.0, safetyCar: 8.5 },
  "CP:Guanabara": { cityCode: "CP", commute: "30-35 min do Nubank (Viracopos)", urbanBreathing: 5.0, commuteLogistics: 8.4, buildingStock: 8.6, budgetFit: 9.0, safetyCar: 8.5 },
  "CP:Chácara Primavera": { cityCode: "CP", commute: "30-35 min do Nubank (Viracopos)", urbanBreathing: 5.7, commuteLogistics: 7.4, buildingStock: 8.4, budgetFit: 8.4, safetyCar: 8.5 },
  "CP:Chácara da Barra": { cityCode: "CP", commute: "25-30 min do Nubank (Viracopos)", urbanBreathing: 5.7, commuteLogistics: 7.6, buildingStock: 8.2, budgetFit: 8.2, safetyCar: 8.5 },
  "CP:Jd. Chapadão": { cityCode: "CP", commute: "30-35 min do Nubank (Viracopos)", urbanBreathing: 6.3, commuteLogistics: 6.5, buildingStock: 6.5, budgetFit: 7.8, safetyCar: 8.5 },
  "CP:Jardim Chapadão": { cityCode: "CP", commute: "30-35 min do Nubank (Viracopos)", urbanBreathing: 6.3, commuteLogistics: 6.5, buildingStock: 6.5, budgetFit: 7.8, safetyCar: 8.5 },
  "CP:Castelo": { cityCode: "CP", commute: "30-35 min do Nubank (Viracopos)", urbanBreathing: 7.8, commuteLogistics: 6.5, buildingStock: 6.8, budgetFit: 8.0, safetyCar: 8.4 },
  "CP:Parque Prado": { cityCode: "CP", commute: "15 min do Nubank (Viracopos)", urbanBreathing: 5.8, commuteLogistics: 9.4, buildingStock: 7.5, budgetFit: 8.5, safetyCar: 8.5 },
  "CP:Vila Itapura": { cityCode: "CP", commute: "20-25 min do Nubank (Viracopos)", urbanBreathing: 7.2, commuteLogistics: 8.0, buildingStock: 7.8, budgetFit: 8.2, safetyCar: 8.0 },
  "CP:Jardim Proença": { cityCode: "CP", commute: "15-20 min do Nubank (Viracopos)", urbanBreathing: 7.6, commuteLogistics: 8.8, buildingStock: 7.6, budgetFit: 8.2, safetyCar: 8.0 },
  "CP:Bosque": { cityCode: "CP", commute: "15-20 min do Nubank (Viracopos)", urbanBreathing: 6.2, commuteLogistics: 8.8, buildingStock: 8.2, budgetFit: 8.5, safetyCar: 8.5 },
  "CP:Botafogo": { cityCode: "CP", commute: "20-25 min do Nubank (Viracopos)", urbanBreathing: 6.4, commuteLogistics: 8.0, buildingStock: 7.2, budgetFit: 8.6, safetyCar: 6.8 },
  "CP:Centro": { cityCode: "CP", commute: "20-25 min do Nubank (Viracopos)", urbanBreathing: 5.5, commuteLogistics: 8.2, buildingStock: 6.5, budgetFit: 8.8, safetyCar: 5.5 },

  // === SP (São Paulo Capital) ===
  "SP:Vila Nova Conceição": { cityCode: "SP", commute: "20-30 min do Nubank (Pinheiros)", urbanBreathing: 7.8, commuteLogistics: 7.8, buildingStock: 6.5, budgetFit: 4.5, safetyCar: 8.9 },
  "SP:Jardim América": { cityCode: "SP", commute: "10-20 min do Nubank (Pinheiros)", urbanBreathing: 9.0, commuteLogistics: 8.8, buildingStock: 6.8, budgetFit: 5.2, safetyCar: 8.8 },
  "SP:Jardim America": { cityCode: "SP", commute: "10-20 min do Nubank (Pinheiros)", urbanBreathing: 9.0, commuteLogistics: 8.8, buildingStock: 6.8, budgetFit: 5.2, safetyCar: 8.8 },
  "SP:Moema": { cityCode: "SP", commute: "20-30 min do Nubank (Pinheiros)", urbanBreathing: 8.1, commuteLogistics: 7.8, buildingStock: 8.2, budgetFit: 7.8, safetyCar: 8.7 },
  "SP:Indianópolis": { cityCode: "SP", commute: "20-30 min do Nubank (Pinheiros)", urbanBreathing: 8.8, commuteLogistics: 7.8, buildingStock: 8.2, budgetFit: 7.8, safetyCar: 8.7 },
  "SP:Vila Uberabinha": { cityCode: "SP", commute: "20-30 min do Nubank (Pinheiros)", urbanBreathing: 8.5, commuteLogistics: 7.8, buildingStock: 8.2, budgetFit: 8.0, safetyCar: 8.6 },
  "SP:Jardim Paulista": { cityCode: "SP", commute: "15-25 min do Nubank (Pinheiros)", urbanBreathing: 7.0, commuteLogistics: 8.5, buildingStock: 7.0, budgetFit: 6.8, safetyCar: 8.6 },
  "SP:Jardins": { cityCode: "SP", commute: "15-25 min do Nubank (Pinheiros)", urbanBreathing: 8.0, commuteLogistics: 8.5, buildingStock: 7.0, budgetFit: 6.8, safetyCar: 8.6 },
  "SP:Paraíso": { cityCode: "SP", commute: "25-35 min do Nubank (Pinheiros)", urbanBreathing: 7.6, commuteLogistics: 7.4, buildingStock: 7.8, budgetFit: 7.0, safetyCar: 8.4 },
  "SP:Alto de Pinheiros": { cityCode: "SP", commute: "15-25 min do Nubank (Pinheiros)", urbanBreathing: 7.0, commuteLogistics: 8.5, buildingStock: 5.5, budgetFit: 5.0, safetyCar: 8.4 },
  "SP:Itaim Bibi": { cityCode: "SP", commute: "15-25 min do Nubank (Pinheiros)", urbanBreathing: 6.8, commuteLogistics: 8.4, buildingStock: 7.0, budgetFit: 4.8, safetyCar: 8.3 },
  "SP:Vila Mariana": { cityCode: "SP", commute: "30-40 min do Nubank (Pinheiros)", urbanBreathing: 7.0, commuteLogistics: 5.8, buildingStock: 7.5, budgetFit: 7.2, safetyCar: 8.3 },
  "SP:Vila Clementino": { cityCode: "SP", commute: "25-35 min do Nubank (Pinheiros)", urbanBreathing: 6.8, commuteLogistics: 6.5, buildingStock: 7.6, budgetFit: 7.4, safetyCar: 8.3 },
  "SP:Chácara Klabin": { cityCode: "SP", commute: "30-40 min do Nubank (Pinheiros)", urbanBreathing: 6.2, commuteLogistics: 5.8, buildingStock: 8.0, budgetFit: 7.2, safetyCar: 8.4 },
  "SP:Vila Olímpia": { cityCode: "SP", commute: "20-30 min do Nubank (Pinheiros)", urbanBreathing: 6.8, commuteLogistics: 8.0, buildingStock: 7.8, budgetFit: 5.8, safetyCar: 8.2 },
  "SP:Vila Olimpia": { cityCode: "SP", commute: "20-30 min do Nubank (Pinheiros)", urbanBreathing: 6.8, commuteLogistics: 8.0, buildingStock: 7.8, budgetFit: 5.8, safetyCar: 8.2 },
  "SP:Perdizes": { cityCode: "SP", commute: "15-25 min do Nubank (Pinheiros)", urbanBreathing: 6.6, commuteLogistics: 8.0, buildingStock: 6.8, budgetFit: 6.5, safetyCar: 8.2 },
  "SP:Pompeia": { cityCode: "SP", commute: "15-25 min do Nubank (Pinheiros)", urbanBreathing: 6.3, commuteLogistics: 8.0, buildingStock: 7.0, budgetFit: 6.8, safetyCar: 8.1 },
  "SP:Pompéia": { cityCode: "SP", commute: "15-25 min do Nubank (Pinheiros)", urbanBreathing: 6.3, commuteLogistics: 8.0, buildingStock: 7.0, budgetFit: 6.8, safetyCar: 8.1 },
  "SP:Vila Pompéia": { cityCode: "SP", commute: "15-25 min do Nubank (Pinheiros)", urbanBreathing: 6.3, commuteLogistics: 8.0, buildingStock: 7.0, budgetFit: 6.8, safetyCar: 8.1 },
  "SP:Higienópolis": { cityCode: "SP", commute: "20-30 min do Nubank (Pinheiros)", urbanBreathing: 7.8, commuteLogistics: 7.5, buildingStock: 6.5, budgetFit: 6.5, safetyCar: 8.1 },
  "SP:Cerqueira César": { cityCode: "SP", commute: "15-20 min do Nubank (Pinheiros)", urbanBreathing: 7.4, commuteLogistics: 8.6, buildingStock: 7.0, budgetFit: 6.2, safetyCar: 8.2 },
  "SP:Brooklin": { cityCode: "SP", commute: "25-40 min do Nubank (Pinheiros)", urbanBreathing: 7.5, commuteLogistics: 6.8, buildingStock: 7.8, budgetFit: 5.8, safetyCar: 8.0 },
  "SP:Brooklin Paulista": { cityCode: "SP", commute: "25-40 min do Nubank (Pinheiros)", urbanBreathing: 7.5, commuteLogistics: 6.8, buildingStock: 7.8, budgetFit: 5.8, safetyCar: 8.0 },
  "SP:Brooklin Novo": { cityCode: "SP", commute: "25-40 min do Nubank (Pinheiros)", urbanBreathing: 7.5, commuteLogistics: 6.8, buildingStock: 7.8, budgetFit: 5.8, safetyCar: 8.0 },
  "SP:Sumaré": { cityCode: "SP", commute: "10-20 min do Nubank (Pinheiros)", urbanBreathing: 6.0, commuteLogistics: 8.5, buildingStock: 6.0, budgetFit: 6.5, safetyCar: 7.8 },
  "SP:Sumarezinho": { cityCode: "SP", commute: "10-20 min do Nubank (Pinheiros)", urbanBreathing: 7.6, commuteLogistics: 8.6, buildingStock: 6.5, budgetFit: 6.8, safetyCar: 7.8 },
  "SP:Pinheiros": { cityCode: "SP", commute: "5-15 min do Nubank (Capote Valente)", urbanBreathing: 6.2, commuteLogistics: 9.8, buildingStock: 7.2, budgetFit: 5.2, safetyCar: 7.6 },
  "SP:Vila Madalena": { cityCode: "SP", commute: "10-15 min do Nubank (Pinheiros)", urbanBreathing: 7.4, commuteLogistics: 9.0, buildingStock: 6.8, budgetFit: 5.8, safetyCar: 7.5 },
  "SP:Aclimação": { cityCode: "SP", commute: "30-40 min do Nubank (Pinheiros)", urbanBreathing: 7.4, commuteLogistics: 6.0, buildingStock: 7.0, budgetFit: 7.4, safetyCar: 7.6 },
  "SP:Consolação": { cityCode: "SP", commute: "15-25 min do Nubank (Pinheiros)", urbanBreathing: 6.2, commuteLogistics: 8.2, buildingStock: 7.0, budgetFit: 7.2, safetyCar: 6.8 },
  "SP:Bela Vista": { cityCode: "SP", commute: "20-30 min do Nubank (Pinheiros)", urbanBreathing: 6.0, commuteLogistics: 7.8, buildingStock: 6.8, budgetFit: 7.6, safetyCar: 6.5 },
  "SP:Santa Cecília": { cityCode: "SP", commute: "20-30 min do Nubank (Pinheiros)", urbanBreathing: 5.8, commuteLogistics: 7.4, buildingStock: 6.5, budgetFit: 7.8, safetyCar: 5.8 },
  "SP:Liberdade": { cityCode: "SP", commute: "30-40 min do Nubank (Pinheiros)", urbanBreathing: 5.5, commuteLogistics: 6.5, buildingStock: 6.2, budgetFit: 8.0, safetyCar: 5.8 },
  "SP:Brás": { cityCode: "SP", commute: "35-50 min do Nubank (Pinheiros)", urbanBreathing: 4.8, commuteLogistics: 5.5, buildingStock: 6.8, budgetFit: 8.4, safetyCar: 4.5 },
  "SP:República": { cityCode: "SP", commute: "25-35 min do Nubank (Pinheiros)", urbanBreathing: 5.0, commuteLogistics: 7.2, buildingStock: 6.0, budgetFit: 8.4, safetyCar: 4.2 },
  "SP:Sé": { cityCode: "SP", commute: "30-40 min do Nubank (Pinheiros)", urbanBreathing: 4.5, commuteLogistics: 6.8, buildingStock: 5.5, budgetFit: 8.4, safetyCar: 3.8 },
  "SP:Centro": { cityCode: "SP", commute: "25-40 min do Nubank (Pinheiros)", urbanBreathing: 4.8, commuteLogistics: 7.0, buildingStock: 5.8, budgetFit: 8.4, safetyCar: 3.8 },
  "SP:Campos Elíseos": { cityCode: "SP", commute: "25-35 min do Nubank (Pinheiros)", urbanBreathing: 4.5, commuteLogistics: 7.0, buildingStock: 5.5, budgetFit: 8.6, safetyCar: 3.5 },

  // === BSB (Águas Claras, Brasília - DF — Benchmark de Referência Atual) ===
  "BSB:Águas Claras": { cityCode: "BSB", commute: "Benchmark Referência Atual (Águas Claras - DF)", urbanBreathing: 8.5, commuteLogistics: 8.5, buildingStock: 9.2, budgetFit: 9.2, safetyCar: 8.8 },
  "BSB:Aguas Claras": { cityCode: "BSB", commute: "Benchmark Referência Atual (Águas Claras - DF)", urbanBreathing: 8.5, commuteLogistics: 8.5, buildingStock: 9.2, budgetFit: 9.2, safetyCar: 8.8 },
  "BSB:Norte (Águas Claras)": { cityCode: "BSB", commute: "Benchmark Referência Atual (Águas Claras Norte - DF)", urbanBreathing: 8.6, commuteLogistics: 8.5, buildingStock: 9.3, budgetFit: 9.2, safetyCar: 8.8 },
  "BSB:Sul (Águas Claras)": { cityCode: "BSB", commute: "Benchmark Referência Atual (Águas Claras Sul - DF)", urbanBreathing: 8.5, commuteLogistics: 8.5, buildingStock: 9.2, budgetFit: 9.2, safetyCar: 8.8 },
  "BSB:Águas Claras Norte": { cityCode: "BSB", commute: "Benchmark Referência Atual (Águas Claras Norte - DF)", urbanBreathing: 8.6, commuteLogistics: 8.5, buildingStock: 9.3, budgetFit: 9.2, safetyCar: 8.8 },
  "BSB:Águas Claras Sul": { cityCode: "BSB", commute: "Benchmark Referência Atual (Águas Claras Sul - DF)", urbanBreathing: 8.5, commuteLogistics: 8.5, buildingStock: 9.2, budgetFit: 9.2, safetyCar: 8.8 },
};

/** Taquaral's urban breathing comes from the lagoa park; listings away from it (see isNearTaquaralLagoa) breathe like Jd. Guanabara. */
export const TAQUARAL_FAR_FROM_LAGOA_URBAN_BREATHING =
  NEIGHBORHOOD_SAFETY_AND_METRICS["CP:Jd. Guanabara"].urbanBreathing;

const NORMALIZED_NEIGHBORHOOD_METRICS = new Map<
  string,
  NeighborhoodSafetyMetrics
>();
for (const [key, val] of Object.entries(NEIGHBORHOOD_SAFETY_AND_METRICS)) {
  NORMALIZED_NEIGHBORHOOD_METRICS.set(key.toLowerCase(), val);
}

export function resolveNeighborhoodSafetyAndMetrics(
  cityCode: CityHubCode,
  neighborhood: string,
): NeighborhoodSafetyMetrics | undefined {
  const trimmed = neighborhood.trim();
  const norm = normalizeNeighborhoodKey(trimmed, cityCode);
  return (
    NORMALIZED_NEIGHBORHOOD_METRICS.get(
      `${cityCode}:${trimmed}`.toLowerCase(),
    ) ??
    NORMALIZED_NEIGHBORHOOD_METRICS.get(`${cityCode}:${norm}`.toLowerCase())
  );
}

export function computeWeightedNeighborhoodScore(
  scores: {
    urbanBreathing: number;
    commuteLogistics: number;
    safetyCar: number;
  },
  weights: ScoringWeights,
): number {
  const wSum =
    weights.urbanBreathingWeight +
    weights.commuteLogisticsWeight +
    weights.safetyCarWeight;

  if (wSum <= 0) return 7.0;

  const weighted =
    (scores.urbanBreathing * weights.urbanBreathingWeight +
      scores.commuteLogistics * weights.commuteLogisticsWeight +
      scores.safetyCar * weights.safetyCarWeight) /
    wSum;

  const safetyScale = Math.min(1, Math.max(0, weights.safetyCarWeight));
  let streetSafetyDelta = 0;
  if (scores.safetyCar >= 8.5) {
    streetSafetyDelta = 0.3 * safetyScale;
  } else if (scores.safetyCar < 8.0) {
    streetSafetyDelta = -(8.0 - scores.safetyCar) * 0.85 * safetyScale;
    if (scores.safetyCar < 6.5) {
      streetSafetyDelta -= 1.2 * safetyScale;
    }
  }

  const commuteScale = Math.min(1, Math.max(0, weights.commuteLogisticsWeight));
  let commuteDistanceDelta = 0;
  if (scores.commuteLogistics < 7.0) {
    commuteDistanceDelta = -(7.0 - scores.commuteLogistics) * 0.65 * commuteScale;
    if (scores.commuteLogistics <= 4.0) {
      commuteDistanceDelta -= 1.4 * commuteScale;
    }
  }

  const breathingScale = Math.min(1, Math.max(0, weights.urbanBreathingWeight));
  let urbanBreathingDelta = 0;
  if (scores.urbanBreathing >= URBAN_BREATHING_BONUS_FULL_AT) {
    urbanBreathingDelta = URBAN_BREATHING_MAX_BONUS * breathingScale;
  } else if (scores.urbanBreathing >= URBAN_BREATHING_BONUS_FROM) {
    urbanBreathingDelta =
      ((scores.urbanBreathing - URBAN_BREATHING_BONUS_FROM) /
        (URBAN_BREATHING_BONUS_FULL_AT - URBAN_BREATHING_BONUS_FROM)) *
      URBAN_BREATHING_MAX_BONUS *
      breathingScale;
  } else {
    urbanBreathingDelta =
      -(URBAN_BREATHING_BONUS_FROM - scores.urbanBreathing) *
      URBAN_BREATHING_PENALTY_PER_POINT *
      breathingScale;
  }

  const finalScore = Math.max(
    1.0,
    Math.min(
      10.0,
      weighted +
        streetSafetyDelta +
        commuteDistanceDelta +
        urbanBreathingDelta,
    ),
  );
  return Math.round(finalScore * 100) / 100;
}

// Snapshot catalog labels that disagree with the centroid distance (14.4 km × 2.2 min/km for Jd. Guanabara;
// BH: OSRM route to Terraço Jardim, see the BH rows of NEIGHBORHOOD_SAFETY_AND_METRICS).
// Label only: commute points come from commuteLogisticsScore and the CP far-commute distance rule.
const CATALOG_COMMUTE_LABEL_FIXES: Record<string, string> = {
  "CP:Jd. Guanabara": "30-35 min",
  "CP:Jardim Guanabara": "30-35 min",
  "CP:Guanabara": "30-35 min",
  "BH:Lourdes": "11-25 min",
  "BH:Funcionários": "9-25 min",
  "BH:Savassi": "10-25 min",
  "BH:Santo Agostinho": "11-35 min",
  "BH:Sion": "8-20 min",
};
const CATALOG_HUB_LABEL_FIXES: Partial<Record<CityHubCode, string>> = {
  BH: "Terraço Jardim / Belvedere (Centro-Sul)",
};

export function computeDynamicNeighborhoods(
  neighborhoods: NeighborhoodEntry[],
  weights: ScoringWeights,
): {
  ranked: ComputedNeighborhood[];
  cityAverages: {
    cityCode: CityHubCode;
    cityName: string;
    top3Avg: number;
    top5Avg: number;
    top3Names: string[];
  }[];
} {
  const computed = neighborhoods.map((n) => {
    const calibrated = resolveNeighborhoodSafetyAndMetrics(
      n.cityCode,
      n.neighborhood,
    );
    const effectiveSafetyCar =
      calibrated && calibrated.safetyCar < 6.5
        ? Math.min(n.safetyCarScore, calibrated.safetyCar)
        : n.safetyCarScore;
    const effectiveUrbanBreathing =
      calibrated && calibrated.urbanBreathing < URBAN_BREATHING_CALIBRATION_CAP_BELOW
        ? Math.min(n.urbanBreathingScore, calibrated.urbanBreathing)
        : n.urbanBreathingScore;
    const effectiveCommuteLogistics = calibrated
      ? Math.min(n.commuteLogisticsScore, calibrated.commuteLogistics)
      : n.commuteLogisticsScore;

    const rawDynamicScore = computeWeightedNeighborhoodScore(
      {
        urbanBreathing: effectiveUrbanBreathing,
        commuteLogistics: effectiveCommuteLogistics,
        safetyCar: effectiveSafetyCar,
      },
      weights,
    );

    const dynamicScore =
      n.cityCode === "SP"
        ? Math.round(Math.max(1.0, rawDynamicScore - 1.5) * 100) / 100
        : rawDynamicScore;

    const safetyPenaltyNote =
      effectiveSafetyCar < 6.5
        ? ` [Penalidade severa de segurança ao sair na rua aplicada: nota ${effectiveSafetyCar.toFixed(1)}/10]`
        : effectiveSafetyCar < 8.0
          ? ` [Penalidade progressiva de segurança urbana: nota ${effectiveSafetyCar.toFixed(1)}/10]`
          : effectiveSafetyCar >= 8.5
            ? ` [Bônus de bolha caminhável segura: +0.3]`
            : "";
    const spDiscountNote =
      n.cityCode === "SP" ? " [Desconto SP Capital: -1.50]" : "";

    const dynamicJustification =
      `Nota Dinâmica ${dynamicScore.toFixed(2)}/10 (Base original: ${n.baseScore.toFixed(1)}) — ` +
      `Composição ponderada: Respiração Urbana ${effectiveUrbanBreathing.toFixed(1)} (peso ${weights.urbanBreathingWeight.toFixed(1)}x), ` +
      `Logística Nubank ${effectiveCommuteLogistics.toFixed(1)} (peso ${weights.commuteLogisticsWeight.toFixed(1)}x), ` +
      `Segurança & Carro ${effectiveSafetyCar.toFixed(1)} (peso ${weights.safetyCarWeight.toFixed(1)}x).${safetyPenaltyNote}${spDiscountNote} ` +
      n.detailedJustification;

    return {
      ...n,
      commuteTime: CATALOG_COMMUTE_LABEL_FIXES[`${n.cityCode}:${n.neighborhood}`] ?? n.commuteTime,
      nubankHub: CATALOG_HUB_LABEL_FIXES[n.cityCode] ?? n.nubankHub,
      urbanBreathingScore: effectiveUrbanBreathing,
      commuteLogisticsScore: effectiveCommuteLogistics,
      safetyCarScore: effectiveSafetyCar,
      dynamicScore,
      dynamicOverallRank: 0,
      dynamicCityRank: 0,
      dynamicJustification,
    };
  });

  computed.sort(
    (a, b) =>
      b.dynamicScore - a.dynamicScore || a.overallPosition - b.overallPosition,
  );

  const cityCounters = new Map<CityHubCode, number>();
  computed.forEach((item, idx) => {
    item.dynamicOverallRank = idx + 1;
    const cRank = (cityCounters.get(item.cityCode) ?? 0) + 1;
    cityCounters.set(item.cityCode, cRank);
    item.dynamicCityRank = cRank;
  });

  const cities: { code: CityHubCode; name: string }[] = [
    { code: "BH", name: "Belo Horizonte" },
    { code: "CP", name: "Campinas" },
    { code: "SP", name: "São Paulo" },
    { code: "RJ", name: "Rio de Janeiro" },
  ];

  const cityAverages = cities
    .map((c) => {
      const inCity = computed.filter((n) => n.cityCode === c.code);
      const top3 = inCity.slice(0, 3);
      const top5 = inCity.slice(0, 5);
      const avg = (arr: ComputedNeighborhood[]) =>
        arr.length
          ? Math.round(
              (arr.reduce((s, x) => s + x.dynamicScore, 0) / arr.length) * 100,
            ) / 100
          : 0;
      return {
        cityCode: c.code,
        cityName: c.name,
        top3Avg: avg(top3),
        top5Avg: avg(top5),
        top3Names: top3.map((x) => x.neighborhood),
      };
    })
    .sort((a, b) => b.top3Avg - a.top3Avg);

  return { ranked: computed, cityAverages };
}

export function normalizeNeighborhoodKey(
  nb: string,
  cityCode?: CityHubCode,
): string {
  const trimmed = nb.trim();
  if (trimmed === "Jardim Guanabara" || trimmed === "Guanabara") {
    return "Jd. Guanabara";
  }
  if (trimmed === "Jardim Chapadão") return "Jd. Chapadão";
  if (trimmed === "Parque Taquaral") return "Taquaral";
  if (trimmed === "Botafogo" && (!cityCode || cityCode === "RJ")) {
    return "Botafogo (Orla)";
  }
  if (trimmed === "Tijuca") return "Tijuca (Pç Uruguai)";
  if (
    trimmed === "Jardim Oceânico" ||
    trimmed === "Jardim Oceanico" ||
    trimmed === "Barra da Tijuca"
  ) {
    return "Jd. Oceânico";
  }
  if (trimmed === "Jardim America") return "Jardim América";
  if (trimmed === "Vila Olimpia") return "Vila Olímpia";
  if (trimmed === "Grajau") return "Grajaú";
  if (trimmed === "Humaita") return "Humaitá";
  return trimmed;
}

