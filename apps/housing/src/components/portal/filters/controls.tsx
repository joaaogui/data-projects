"use client";

import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";

/** Sheet controls stay touch-friendly on mobile and sleek/compact on desktop. */
const TOUCH = "min-h-9 sm:min-h-7.5";

export function formatCount(n: number | undefined): string | null {
  if (n === undefined) return null;
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(".", ",")}k` : String(n);
}

export function Chip({
  active,
  onClick,
  children,
  count,
  icon,
  size = "sheet",
  title,
  className = "",
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  count?: number;
  icon?: ReactNode;
  size?: "sheet" | "bar";
  title?: string;
  className?: string;
}) {
  const countLabel = formatCount(count);
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      title={title}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
        size === "bar" ? "h-8 rounded-full px-3" : TOUCH
      } ${
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card text-foreground hover:bg-secondary"
      } ${className}`}
    >
      {icon}
      <span>{children}</span>
      {countLabel !== null && (
        <span
          className={`font-mono text-[11px] font-medium ${active ? "opacity-75" : "text-muted-foreground"}`}
        >
          {countLabel}
        </span>
      )}
    </button>
  );
}

export function Segmented<T extends string | number | null>({
  label,
  options,
  value,
  onChange,
  multiple = false,
  values,
  onToggle,
}: {
  label: string;
  options: { value: T; label: ReactNode; count?: number; title?: string }[];
  value?: T;
  onChange?: (v: T) => void;
  multiple?: boolean;
  values?: T[];
  onToggle?: (v: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-lg border bg-background p-0.5"
    >
      {options.map((opt) => {
        const active = multiple ? (values ?? []).includes(opt.value) : value === opt.value;
        const countLabel = formatCount(opt.count);
        return (
          <button
            key={String(opt.value)}
            type="button"
            aria-pressed={active}
            title={opt.title}
            onClick={() => (multiple ? onToggle?.(opt.value) : onChange?.(opt.value))}
            className={`inline-flex items-center gap-1 rounded-md px-3 text-xs font-semibold transition-colors ${TOUCH} ${
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {opt.label}
            {countLabel !== null && (
              <span className="font-mono text-[10px] font-medium opacity-70">{countLabel}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  hint,
  testId,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: ReactNode;
  testId?: string;
}) {
  return (
    <label className={`flex cursor-pointer items-center justify-between gap-3 text-xs font-medium ${TOUCH}`}>
      <span className="min-w-0">
        {label}
        {hint && <span className="ml-1 font-normal text-muted-foreground">{hint}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        data-testid={testId}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-5 w-9 shrink-0 rounded-full border bg-secondary transition-colors peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary after:absolute after:left-0.5 after:top-0.5 after:h-3.5 after:w-3.5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4"
      />
    </label>
  );
}

export function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-[11px] font-semibold text-muted-foreground">{label}</div>
      {children}
    </div>
  );
}

export function Section({
  title,
  activeCount,
  summary,
  defaultOpen = false,
  children,
}: {
  title: string;
  activeCount: number;
  summary?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen}
      className="group/category border-b last:border-b-0">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 text-sm font-semibold hover:text-foreground">
        <span className="flex-1">{title}</span>
        {activeCount > 0 ? (
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-foreground">{activeCount}</span>
        ) : (
          <span className="hidden text-xs font-normal text-muted-foreground sm:inline group-open/category:invisible">{summary}</span>
        )}
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open/category:rotate-180" />
      </summary>
      <div className="flex flex-col gap-4 pb-5">{children}</div>
    </details>
  );
}

const SLIDER_MIN = 1500;
const SLIDER_MAX = 8000;
const SLIDER_STEP = 100;

/** Sleek monthly total range: clean preset pills, refined slider, and optional exact min/max inputs. */
export function PriceRange({
  min,
  max,
  onChange,
  ideal = 4500,
  cap = 5000,
}: {
  min: number | null;
  max: number | null;
  onChange: (next: { min: number | null; max: number | null }) => void;
  ideal?: number;
  cap?: number;
}) {
  const [editing, setEditing] = useState(min !== null);
  const shown = max ?? SLIDER_MAX;
  const fillPct = Math.max(0, Math.min(100, ((shown - SLIDER_MIN) / (SLIDER_MAX - SLIDER_MIN)) * 100));
  const brl = (n: number) => n.toLocaleString("pt-BR");
  const valueLabel =
    max === null && min === null
      ? "Qualquer"
      : min !== null && max !== null
        ? `R$ ${brl(min)} – R$ ${brl(max)}`
        : max !== null
          ? `Até R$ ${brl(max)}`
          : `A partir de R$ ${brl(min!)}`;

  const presets = [
    { label: "Qualquer", aria: "Qualquer valor", value: null as number | null },
    { label: `Ideal · ${brl(ideal)}`, aria: `ideal: até R$ ${brl(ideal)}`, value: ideal },
    { label: `Teto · ${brl(cap)}`, aria: `teto: até R$ ${brl(cap)}`, value: cap },
    { label: "≤ 6.000", aria: "Até R$ 6.000", value: 6000 },
  ];

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border bg-background/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          Pacote mensal
        </span>
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
            {valueLabel}
          </span>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {editing ? "fechar" : "editar"}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {presets.map((preset) => {
          const active = min === null && max === preset.value;
          return (
            <button
              key={preset.label}
              type="button"
              aria-label={preset.aria}
              aria-pressed={active}
              onClick={() => onChange({ min: null, max: preset.value })}
              className={`inline-flex h-7 items-center rounded-md border px-2 text-[11px] font-medium transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-1 pt-0.5">
        <div className="relative flex h-5 items-center">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${fillPct}%` }}
            />
          </div>
          <input
            type="range"
            min={SLIDER_MIN}
            max={SLIDER_MAX}
            step={SLIDER_STEP}
            aria-label="Valor total mensal máximo"
            value={shown}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChange({ min, max: v >= SLIDER_MAX ? null : v });
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 rounded-full border-2 border-primary bg-card shadow-xs transition-all"
            style={{ left: `${fillPct}%` }}
          />
        </div>
        <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
          <span>R$ {brl(SLIDER_MIN)}</span>
          <span>R$ {brl(SLIDER_MAX)}+</span>
        </div>
      </div>

      {editing && (
        <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-sans text-[10px] font-medium text-muted-foreground">Mínimo (R$)</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step={100}
              placeholder="0"
              aria-label="Valor mensal mínimo"
              value={min ?? ""}
              onChange={(e) => onChange({ min: e.target.value === "" ? null : Number(e.target.value), max })}
              className="h-8 w-full rounded-lg border bg-card px-2.5 text-right focus:outline-hidden focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-sans text-[10px] font-medium text-muted-foreground">Máximo (R$)</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step={100}
              placeholder="Sem limite"
              aria-label="Valor mensal máximo"
              value={max ?? ""}
              onChange={(e) => onChange({ min, max: e.target.value === "" ? null : Number(e.target.value) })}
              className="h-8 w-full rounded-lg border bg-card px-2.5 text-right focus:outline-hidden focus:ring-2 focus:ring-ring"
            />
          </label>
        </div>
      )}
    </div>
  );
}
