"use client";

import { BUILTIN_PRESETS } from "@/lib/scoring-engine";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useEffect } from "react";

import type { PortalController } from "@/components/portal/use-portal-controller";

const SHORT_PRESET_LABELS: Record<string, string> = {
  perfeito: "Perfeito",
  "balanced-original": "Equilibrado",
  "anti-velharia": "Anti-velharia",
  "nuances-first": "Nuances",
  "nuances-focus": "Nuances",
  "short-commute": "Perto do Nu",
  "budget-strict": "Econômico",
};

function shortPresetLabel(id: string, fallback: string): string {
  if (SHORT_PRESET_LABELS[id]) return SHORT_PRESET_LABELS[id];
  const clean = fallback.replace(/^\p{Extended_Pictographic}\s*/u, "");
  return clean.split(/[(·]/)[0]?.trim() || clean;
}

interface SliderRowProps {
  id: string;
  label: string;
  valueLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  title?: string;
}

function SliderRow({
  id,
  label,
  valueLabel,
  value,
  min,
  max,
  step,
  onChange,
  title,
}: SliderRowProps) {
  const clamped = Math.min(max, Math.max(min, value));
  const pct = max > min ? ((clamped - min) / (max - min)) * 100 : 0;

  return (
    <div className="space-y-1.5" title={title}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <label htmlFor={id} className="truncate font-medium text-foreground">
          {label}
        </label>
        <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-foreground">
          {valueLabel}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={clamped}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          background: `linear-gradient(to right, hsl(var(--foreground)) 0%, hsl(var(--foreground)) ${pct}%, hsl(var(--secondary)) ${pct}%, hsl(var(--secondary)) 100%)`,
        }}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full outline-none [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-foreground/20 [&::-webkit-slider-thumb]:bg-background [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:transition-transform hover:[&::-webkit-slider-thumb]:scale-110 [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-foreground/20 [&::-moz-range-thumb]:bg-background [&::-moz-range-thumb]:shadow-sm"
      />
    </div>
  );
}

interface SwitchRowProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function SwitchRow({ id, label, checked, onChange }: SwitchRowProps) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <label htmlFor={id} className="cursor-pointer font-medium text-foreground">
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
          checked
            ? "border-foreground bg-foreground"
            : "border-border bg-secondary"
        }`}
      >
        <span
          className={`pointer-events-none block h-3.5 w-3.5 rounded-full bg-background shadow-xs transition-transform ${
            checked ? "translate-x-4" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

export function WeightsPanel({ ctl }: { ctl: PortalController }) {
  const {
    activePresetId,
    applyPreset,
    setShowSlidersDrawer,
    showSlidersDrawer,
    updateWeight,
    weights,
  } = ctl;

  useEffect(() => {
    if (!showSlidersDrawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowSlidersDrawer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSlidersDrawer, setShowSlidersDrawer]);

  if (!showSlidersDrawer) return null;

  const isCustom = !BUILTIN_PRESETS.some((p) => p.id === activePresetId);

  return (
    <section
      aria-label="Calibrar ranking"
      className="space-y-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-muted-foreground" />
            <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
              Calibrar ranking
            </h2>
            {isCustom && (
              <span className="rounded-md border bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                Personalizado
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Ajustes aplicam em tempo real aos imóveis e bairros.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset("balanced-original")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSlidersDrawer(false)}
            aria-label="Fechar calibrador"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Preset strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {BUILTIN_PRESETS.map((preset) => {
          const active = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              title={preset.description}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? "bg-foreground text-background"
                  : "border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              {shortPresetLabel(preset.id, preset.name)}
            </button>
          );
        })}
      </div>

      {/* 3 balanced control groups */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        {/* Column 1: Scoring weights */}
        <div className="space-y-3.5 rounded-lg border bg-background/60 p-3.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Pesos do imóvel
          </h3>
          <SliderRow
            id="weight-neighborhood-multiplier"
            label="Nota do bairro"
            title="Multiplica a nota geral do bairro (até 10 × peso pts)"
            valueLabel={`${weights.neighborhoodMultiplier.toFixed(1)}x`}
            value={weights.neighborhoodMultiplier}
            min={0}
            max={10}
            step={0.5}
            onChange={(val) => updateWeight("neighborhoodMultiplier", val)}
          />
          <SliderRow
            id="weight-modernity-multiplier"
            label="Modernidade"
            title="Multiplica a nota anti-velharia (até 100 × peso pts)"
            valueLabel={`${weights.modernityMultiplier.toFixed(2)}x`}
            value={weights.modernityMultiplier}
            min={0}
            max={1.4}
            step={0.05}
            onChange={(val) => updateWeight("modernityMultiplier", val)}
          />
          <SliderRow
            id="weight-nuances-multiplier"
            label="Nuances (sol, vista, andar, parques)"
            valueLabel={`${(weights.nuancesMultiplier ?? 1).toFixed(1)}x`}
            value={weights.nuancesMultiplier ?? 1}
            min={0}
            max={2.5}
            step={0.1}
            onChange={(val) => updateWeight("nuancesMultiplier", val)}
          />
          <SliderRow
            id="weight-parking-bonus-1"
            label="Bônus 1 vaga"
            valueLabel={`${weights.parkingBonus1 >= 0 ? "+" : ""}${weights.parkingBonus1} pts`}
            value={weights.parkingBonus1}
            min={0}
            max={20}
            step={1}
            onChange={(val) => updateWeight("parkingBonus1", val)}
          />
        </div>

        {/* Column 2: Budget & furniture */}
        <div className="space-y-3.5 rounded-lg border bg-background/60 p-3.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Orçamento & mobília
          </h3>
          <SliderRow
            id="weight-budget-ideal"
            label="Teto ideal (all-in)"
            valueLabel={`R$ ${weights.budgetIdeal.toLocaleString("pt-BR")}`}
            value={weights.budgetIdeal}
            min={3200}
            max={7000}
            step={100}
            onChange={(val) => {
              const nextMax = Math.max(weights.budgetMax, val);
              const nextHardCap = Math.max(weights.budgetHardCap, nextMax + 350);
              updateWeight("budgetIdeal", val);
              if (nextMax !== weights.budgetMax) updateWeight("budgetMax", nextMax);
              if (nextHardCap !== weights.budgetHardCap) updateWeight("budgetHardCap", nextHardCap);
            }}
          />
          <SliderRow
            id="weight-budget-max"
            label="Teto máximo tolerado"
            valueLabel={`R$ ${weights.budgetMax.toLocaleString("pt-BR")}`}
            value={weights.budgetMax}
            min={3600}
            max={8000}
            step={100}
            onChange={(rawVal) => {
              const val = Math.max(rawVal, weights.budgetIdeal);
              const nextHardCap = Math.max(weights.budgetHardCap, val + 350);
              updateWeight("budgetMax", val);
              if (nextHardCap !== weights.budgetHardCap) updateWeight("budgetHardCap", nextHardCap);
            }}
          />
          <SliderRow
            id="weight-unfurnished-bonus"
            label="Bônus não mobiliado"
            valueLabel={`+${weights.unfurnishedBonus} pts`}
            value={weights.unfurnishedBonus}
            min={0}
            max={25}
            step={1}
            onChange={(val) => updateWeight("unfurnishedBonus", val)}
          />
          <SliderRow
            id="weight-furnished-penalty"
            label="Penalidade mobiliado"
            valueLabel={`${weights.furnishedPenalty} pts`}
            value={weights.furnishedPenalty}
            min={-40}
            max={0}
            step={1}
            onChange={(val) => updateWeight("furnishedPenalty", val)}
          />
        </div>

        {/* Column 3: Neighborhood & rules */}
        <div className="space-y-3.5 rounded-lg border bg-background/60 p-3.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Bairro & regras
          </h3>
          <SliderRow
            id="weight-urban-breathing"
            label="Vida urbana"
            title="9 critérios de respiração urbana e vitalidade do bairro"
            valueLabel={`${weights.urbanBreathingWeight.toFixed(1)}x`}
            value={weights.urbanBreathingWeight}
            min={0}
            max={3.5}
            step={0.1}
            onChange={(val) => updateWeight("urbanBreathingWeight", val)}
          />
          <SliderRow
            id="weight-commute-logistics"
            label="Logística até o Nu"
            valueLabel={`${weights.commuteLogisticsWeight.toFixed(1)}x`}
            value={weights.commuteLogisticsWeight}
            min={0}
            max={3.5}
            step={0.1}
            onChange={(val) => updateWeight("commuteLogisticsWeight", val)}
          />
          <SliderRow
            id="weight-safety-car"
            label="Segurança pública"
            title="Avalia segurança nas ruas e índices de criminalidade do bairro (historicamente chamado de safetyCar)."
            valueLabel={`${weights.safetyCarWeight.toFixed(1)}x`}
            value={weights.safetyCarWeight}
            min={0}
            max={3.5}
            step={0.1}
            onChange={(val) => updateWeight("safetyCarWeight", val)}
          />
          <div className="grid grid-cols-2 gap-3 pt-0.5">
            <SliderRow
              id="weight-min-area-m2"
              label="Área mín."
              valueLabel={`${weights.minAreaM2} m²`}
              value={weights.minAreaM2}
              min={30}
              max={70}
              step={1}
              onChange={(val) => {
                updateWeight("minAreaM2", val);
                if (weights.maxAreaM2 < val) updateWeight("maxAreaM2", val);
              }}
            />
            <SliderRow
              id="weight-max-area-m2"
              label="Área máx."
              valueLabel={`${weights.maxAreaM2} m²`}
              value={weights.maxAreaM2}
              min={50}
              max={150}
              step={5}
              onChange={(val) => updateWeight("maxAreaM2", Math.max(val, weights.minAreaM2))}
            />
          </div>
          <div className="space-y-2 border-t pt-2.5">
            <SwitchRow
              id="weight-require-parking"
              label="Exigir ≥ 1 vaga"
              checked={weights.requireParking}
              onChange={(next) => updateWeight("requireParking", next)}
            />
            <SwitchRow
              id="weight-penalize-mega-condo"
              label="Penalizar megacondomínio"
              checked={weights.penalizeMegaCondo ?? true}
              onChange={(next) => updateWeight("penalizeMegaCondo", next)}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
