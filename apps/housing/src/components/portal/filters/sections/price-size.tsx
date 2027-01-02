"use client";

import { Field, PriceRange, Section, Segmented } from "@/components/portal/filters/controls";
import { useSectionState, type SectionContext } from "@/components/portal/filters/sections/shared";
import { AREA_OPTIONS } from "@/lib/filter-options";
import { useState } from "react";

const GROUPS = ["price", "area", "bedrooms", "bathrooms", "parking"] as const;

function toggleNumber(list: number[], v: number): number[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v].sort((a, b) => a - b);
}

export function PriceSizeSection({ ctx }: { ctx: SectionContext }) {
  const { state, set, activeIn } = useSectionState(ctx.store);
  const isPreset = AREA_OPTIONS.some((o) => o.isActive(state));
  const [customArea, setCustomArea] = useState(
    !isPreset && (state.minAreaM2 !== null || state.maxAreaM2 !== null),
  );
  return (
    <Section title="Preço & tamanho" activeCount={activeIn(GROUPS)} defaultOpen>
      <PriceRange
        min={state.minTotalMonthly}
        max={state.maxTotalMonthly}
        onChange={({ min, max }) => set({ minTotalMonthly: min, maxTotalMonthly: max })}
      />
      <div className="flex flex-col gap-2.5 rounded-xl border bg-background/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">Área útil</span>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
              {state.minAreaM2 === null && state.maxAreaM2 === null
                ? "Qualquer"
                : state.minAreaM2 !== null && state.maxAreaM2 !== null
                  ? `${state.minAreaM2}–${state.maxAreaM2} m²`
                  : state.minAreaM2 !== null
                    ? `≥ ${state.minAreaM2} m²`
                    : `≤ ${state.maxAreaM2} m²`}
            </span>
            <button
              type="button"
              onClick={() => setCustomArea((v) => !v)}
              className="text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {customArea ? "fechar" : "Personalizar…"}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1 rounded-lg bg-secondary/70 p-0.5">
          {[
            {
              id: "any",
              label: "Qualquer",
              active: state.minAreaM2 === null && state.maxAreaM2 === null && !customArea,
              onClick: () => {
                setCustomArea(false);
                set({ minAreaM2: null, maxAreaM2: null });
              },
            },
            ...AREA_OPTIONS.map((o) => ({
              id: o.id,
              label: o.label,
              active: !customArea && o.isActive(state),
              onClick: () => {
                setCustomArea(false);
                set(o.select(state));
              },
            })),
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={opt.active}
              onClick={opt.onClick}
              className={`inline-flex h-7 flex-1 min-w-fit items-center justify-center rounded-md px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                opt.active
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {customArea && (
          <div className="grid grid-cols-2 gap-2 pt-0.5 font-mono text-xs">
            <label className="flex flex-col gap-1">
              <span className="font-sans text-[10px] font-medium text-muted-foreground">Mínimo (m²)</span>
              <input
                type="number"
                inputMode="numeric"
                placeholder="45"
                aria-label="Área mínima (m²)"
                value={state.minAreaM2 ?? ""}
                onChange={(e) => set({ minAreaM2: e.target.value === "" ? null : Number(e.target.value) })}
                className="h-8 w-full rounded-lg border bg-card px-2.5 text-right focus:outline-hidden focus:ring-2 focus:ring-ring"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-sans text-[10px] font-medium text-muted-foreground">Máximo (m²)</span>
              <input
                type="number"
                inputMode="numeric"
                placeholder="Sem limite"
                aria-label="Área máxima (m²)"
                value={state.maxAreaM2 ?? ""}
                onChange={(e) => set({ maxAreaM2: e.target.value === "" ? null : Number(e.target.value) })}
                className="h-8 w-full rounded-lg border bg-card px-2.5 text-right focus:outline-hidden focus:ring-2 focus:ring-ring"
              />
            </label>
          </div>
        )}
      </div>
      <Field label="Quartos · Banheiros · Vagas">
        <div className="flex flex-wrap gap-2">
          <Segmented<number>
            label="Quartos"
            multiple
            values={state.selectedBedrooms}
            onToggle={(v) => set({ selectedBedrooms: toggleNumber(state.selectedBedrooms, v), minBedrooms: null })}
            options={[
              { value: 1, label: "1q" },
              { value: 2, label: "2q" },
              { value: 3, label: "3q+" },
            ]}
          />
          <Segmented<number>
            label="Banheiros"
            multiple
            values={state.selectedBathrooms}
            onToggle={(v) => set({ selectedBathrooms: toggleNumber(state.selectedBathrooms, v), minBathrooms: null })}
            options={[
              { value: 1, label: "1b" },
              { value: 2, label: "2b" },
              { value: 3, label: "3b+" },
            ]}
          />
          <Segmented<number>
            label="Vagas"
            multiple
            values={state.selectedParking}
            onToggle={(v) => set({ selectedParking: toggleNumber(state.selectedParking, v), minParking: null })}
            options={[
              { value: 1, label: "1v" },
              { value: 2, label: "2v+" },
            ]}
          />
        </div>
      </Field>
    </Section>
  );
}
