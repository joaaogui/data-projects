"use client";

import { useMemo, useState } from "react";
import { BarChart3, X } from "lucide-react";

import type { PortalController } from "@/components/portal/use-portal-controller";

type MetricSort = "avg_asc" | "avg_desc" | "pm2_asc" | "count_desc";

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

export interface PriceMetricInput {
  cityCode: string;
  neighborhood: string;
  totalMonthly: number;
  areaM2: number;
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
      sumArea > 0 ? Math.round(items.reduce((a, p) => a + p.totalMonthly, 0) / sumArea) : 0;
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

const fmtBRL = (v: number) => `R$ ${Math.round(v).toLocaleString("pt-BR")}`;

export function NeighborhoodMetricsTab({ ctl }: { ctl: PortalController }) {
  const { activeTab, filteredItems, filteredTotal, setActiveTab, setSelectedNeighborhoods } = ctl;
  const [sortBy, setSortBy] = useState<MetricSort>("avg_asc");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  const metrics = useMemo(
    () => computeNeighborhoodPriceMetrics(filteredItems),
    [filteredItems],
  );

  const summary = useMemo(() => {
    if (filteredItems.length === 0) {
      return { avgMonthly: 0, avgPerM2: 0 };
    }
    const totalSum = filteredItems.reduce((a, p) => a + p.totalMonthly, 0);
    const areaSum = filteredItems.reduce((a, p) => a + (p.areaM2 > 0 ? p.areaM2 : 0), 0);
    return {
      avgMonthly: Math.round(totalSum / filteredItems.length),
      avgPerM2: areaSum > 0 ? Math.round(totalSum / areaSum) : 0,
    };
  }, [filteredItems]);

  const sorted = useMemo(() => {
    const copy = [...metrics];
    copy.sort((a, b) => {
      if (sortBy === "avg_asc") return a.avgMonthly - b.avgMonthly;
      if (sortBy === "avg_desc") return b.avgMonthly - a.avgMonthly;
      if (sortBy === "pm2_asc") return a.avgPerM2 - b.avgPerM2;
      return b.count - a.count || a.avgMonthly - b.avgMonthly;
    });
    return copy;
  }, [metrics, sortBy]);

  if (activeTab !== "metrics") return null;

  const maxAvg = Math.max(1, ...metrics.map((m) => m.avgMonthly));
  const compared = sorted.filter((m) => selectedKeys.includes(m.key));
  const toggleCompare = (key: string) =>
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key].slice(-6),
    );

  return (
    <section
      aria-label="Métricas experimentais por bairro"
      className="space-y-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Métricas de bairros
            </h2>
            <span className="rounded-md border bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              Experimental
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Preço médio considerando os filtros ativos. Clique nos bairros para comparar lado a lado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ["avg_asc", "Menor média"],
              ["avg_desc", "Maior média"],
              ["pm2_asc", "Menor R$/m²"],
              ["count_desc", "Mais anúncios"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSortBy(id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                sortBy === id
                  ? "bg-foreground text-background"
                  : "border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-lg border bg-background/60 p-3">
          <p className="text-[11px] text-muted-foreground">Anúncios analisados</p>
          <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-foreground">
            {filteredItems.length}
          </p>
          {filteredTotal > filteredItems.length && (
            <p className="text-[10px] text-muted-foreground">
              de {filteredTotal} no filtro atual
            </p>
          )}
        </div>
        <div className="rounded-lg border bg-background/60 p-3">
          <p className="text-[11px] text-muted-foreground">Bairros</p>
          <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-foreground">
            {metrics.length}
          </p>
        </div>
        <div className="rounded-lg border bg-background/60 p-3">
          <p className="text-[11px] text-muted-foreground">Preço médio geral</p>
          <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-foreground">
            {filteredItems.length > 0 ? fmtBRL(summary.avgMonthly) : "—"}
          </p>
        </div>
        <div className="rounded-lg border bg-background/60 p-3">
          <p className="text-[11px] text-muted-foreground">R$/m² médio</p>
          <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-foreground">
            {filteredItems.length > 0 ? `${fmtBRL(summary.avgPerM2)}/m²` : "—"}
          </p>
        </div>
      </div>

      {/* Side-by-side comparison tray */}
      {compared.length > 0 && (
        <div className="space-y-2.5 rounded-lg border bg-background/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Comparação ({compared.length})
            </h3>
            <button
              type="button"
              onClick={() => setSelectedKeys([])}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
              Limpar seleção
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {compared.map((row) => {
              const diff = row.avgMonthly - summary.avgMonthly;
              const diffPct = summary.avgMonthly > 0 ? Math.round((diff / summary.avgMonthly) * 100) : 0;
              return (
                <div
                  key={row.key}
                  className="space-y-1.5 rounded-lg border bg-card p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-foreground">{row.neighborhood}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {row.cityCode} · {row.count} {row.count === 1 ? "anúncio" : "anúncios"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleCompare(row.key)}
                      aria-label={`Remover ${row.neighborhood}`}
                      className="rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="font-mono text-base font-bold tabular-nums text-foreground">
                    {fmtBRL(row.avgMonthly)}/mês
                  </p>
                  <p className="text-[11px] tabular-nums text-muted-foreground">
                    {diff === 0
                      ? "Igual à média geral"
                      : `${diff > 0 ? "+" : ""}${fmtBRL(diff)} (${diffPct > 0 ? "+" : ""}${diffPct}%) vs média`}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 border-t pt-2 text-[11px] tabular-nums text-muted-foreground">
                    <span>Mediana: {fmtBRL(row.medianMonthly)}</span>
                    <span>R$/m²: {fmtBRL(row.avgPerM2)}</span>
                    <span>Faixa: {fmtBRL(row.minMonthly)}–{fmtBRL(row.maxMonthly)}</span>
                    <span>Área média: {row.avgAreaM2} m²</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedNeighborhoods([row.key]);
                      setActiveTab("properties");
                    }}
                    className="mt-1 inline-flex w-full items-center justify-center rounded-md border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-secondary"
                  >
                    Ver anúncios
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Horizontal comparison bars */}
      {sorted.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
          Nenhum anúncio encontrado com os filtros ativos.
        </p>
      ) : (
        <div className="divide-y rounded-lg border bg-background/40">
          {sorted.map((row) => {
            const pct = Math.max(4, Math.round((row.avgMonthly / maxAvg) * 100));
            const isSelected = selectedKeys.includes(row.key);
            return (
              <button
                key={row.key}
                type="button"
                onClick={() => toggleCompare(row.key)}
                className={`flex w-full flex-col gap-1.5 px-3.5 py-2.5 text-left transition-colors sm:flex-row sm:items-center sm:gap-4 ${
                  isSelected ? "bg-secondary/70" : "hover:bg-secondary/40"
                }`}
              >
                <div className="flex w-full shrink-0 items-center justify-between gap-2 sm:w-48">
                  <span className="truncate text-xs font-semibold text-foreground">
                    {row.neighborhood}
                  </span>
                  <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {row.count}
                  </span>
                </div>

                <div className="flex flex-1 items-center gap-3">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-secondary">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full transition-all ${
                        isSelected ? "bg-foreground" : "bg-foreground/65"
                      }`}
                    />
                  </div>
                  <div className="w-28 shrink-0 text-right font-mono tabular-nums">
                    <p className="text-xs font-bold text-foreground">{fmtBRL(row.avgMonthly)}</p>
                    <p className="text-[10px] text-muted-foreground">{fmtBRL(row.avgPerM2)}/m²</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
