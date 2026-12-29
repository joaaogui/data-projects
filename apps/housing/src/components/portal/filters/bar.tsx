"use client";

import { Chip } from "@/components/portal/filters/controls";
import { FilterSheet } from "@/components/portal/filters/sheet";
import { ViewsMenu } from "@/components/portal/filters/views";
import type { PortalController } from "@/components/portal/use-portal-controller";
import { PINNED_OPTIONS } from "@/lib/filter-options";
import { SORT_BY_OPTIONS, type SortByOption } from "@/lib/property-filters";
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  MapPin,
  Clock,
  Columns2,
  Copy,
  Eye,
  Heart,
  List,
  Map as MapIcon,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  SquareParking,
  Sun,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useCallback, useRef, useState, type ReactNode } from "react";

const PINNED_ICONS: Record<string, ReactNode> = {
  "price:4500": <Wallet className="h-3.5 w-3.5" />,
  "feat:ac": <Snowflake className="h-3.5 w-3.5" />,
  "floor:HIGH_OR_TOP": <TrendingUp className="h-3.5 w-3.5" />,
  "commute:25": <Clock className="h-3.5 w-3.5" />,
  "feat:free_view_sun": <Sun className="h-3.5 w-3.5" />,
  "feat:balcony": <Eye className="h-3.5 w-3.5" />,
  "feat:doorman_24h": <ShieldCheck className="h-3.5 w-3.5" />,
  "feat:free_parking": <SquareParking className="h-3.5 w-3.5" />,
};

const SLEEK_SORT_OPTIONS: Array<{ value: SortByOption; label: string; shortLabel: string }> = [
  { value: "score_desc", label: "Maior nota", shortLabel: "Nota ↓" },
  { value: "price_asc", label: "Menor preço total", shortLabel: "Preço ↑" },
  { value: "rent_asc", label: "Menor aluguel", shortLabel: "Aluguel ↑" },
  { value: "price_per_m2_asc", label: "Melhor R$/m²", shortLabel: "R$/m² ↑" },
  { value: "age_asc", label: "Mais recente", shortLabel: "Mais recente" },
  { value: "commute_asc", label: "Mais perto do Nu", shortLabel: "Tempo ↑" },
  { value: "area_desc", label: "Maior área", shortLabel: "Área ↓" },
  { value: "floor_desc", label: "Andar mais alto", shortLabel: "Andar ↓" },
  { value: "modernity_desc", label: "Mais moderno", shortLabel: "Moderno ↓" },
];

function SortSelect({ ctl }: { ctl: PortalController }) {
  const { sortBy, setSortBy } = ctl;
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const current =
    SLEEK_SORT_OPTIONS.find((o) => o.value === sortBy) ??
    SORT_BY_OPTIONS.find((o) => o.value === sortBy);
  return (
    <details
      ref={detailsRef}
      className="group relative shrink-0"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary
        aria-label="Ordenar imóveis"
        className="inline-flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-lg border bg-card px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
      >
        <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">{current?.shortLabel ?? "Nota ↓"}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div
        role="menu"
        aria-label="Ordenar imóveis"
        className="absolute right-0 z-40 mt-1.5 w-48 rounded-xl border bg-popover p-1 shadow-lg"
      >
        {SLEEK_SORT_OPTIONS.map((opt) => {
          const active = opt.value === sortBy;
          return (
            <button
              key={opt.value}
              type="button"
              role="menuitemradio"
              aria-checked={active}
              onClick={() => {
                setSortBy(opt.value);
                if (detailsRef.current) detailsRef.current.open = false;
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                active
                  ? "bg-secondary font-semibold text-foreground"
                  : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              }`}
            >
              <span>{opt.label}</span>
              {active && <Check className="h-3.5 w-3.5 shrink-0 text-foreground" />}
            </button>
          );
        })}
      </div>
    </details>
  );
}

function ViewToggle({ ctl }: { ctl: PortalController }) {
  const { viewMode, setViewMode } = ctl;
  const options = [
    { value: "list" as const, label: "Só lista", icon: <List className="h-3.5 w-3.5" />, mobile: true },
    { value: "split" as const, label: "Lista + mapa", icon: <Columns2 className="h-3.5 w-3.5" />, mobile: false },
    { value: "map" as const, label: "Só mapa", icon: <MapIcon className="h-3.5 w-3.5" />, mobile: true },
  ];
  return (
    <div role="group" aria-label="Visualização" className="inline-flex h-9 items-center gap-0.5 rounded-lg border bg-background p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={viewMode === o.value}
          aria-label={o.label}
          title={o.label}
          onClick={() => setViewMode(o.value)}
          className={`${o.mobile ? "inline-flex" : "hidden md:inline-flex"} h-7.5 w-8 items-center justify-center rounded-md transition-colors ${
            viewMode === o.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.icon}
        </button>
      ))}
    </div>
  );
}

function CitySelector({ ctl }: { ctl: PortalController }) {
  const { selectableCityList, selectedCities, handleCitySelect, cityTop3ByCode } = ctl;
  return (
    <div role="group" aria-label="Cidade" className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border bg-background p-0.5">
      {(["ALL", ...selectableCityList] as const).map((city) => {
        const selected = city === "ALL" ? selectedCities.length === 0 : selectedCities.includes(city);
        const info = city === "ALL" ? undefined : cityTop3ByCode.get(city);
        return (
          <button
            key={city}
            type="button"
            aria-pressed={selected}
            title={
              city === "ALL"
                ? "Todas as cidades"
                : `${info?.cityName ?? city}${info ? ` — top 3 bairros ${info.top3Avg.toFixed(2)} (${info.top3Names.join(", ")})` : ""} · clique para combinar cidades`
            }
            onClick={() => handleCitySelect(city)}
            className={`inline-flex h-8 items-center rounded-md px-3 text-xs font-semibold transition-colors sm:h-9 ${
              selected ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {city === "ALL" ? "Todas" : city}
          </button>
        );
      })}
    </div>
  );
}

export function FilterBar({ ctl }: { ctl: PortalController }) {
  const {

    activeFilterPills,
    applyFilterPatch,
    applyPerfeitoFilterPreset,
    copiedTop50Count,
    filterState,
    filteredTotal,
    handleCopyTop50ForAi,
    ineligibleActiveCount,
    isPerfeitoPresetActive,
    onlyFavorites,
    onlyIneligible,

    resetAllFilters,
    searchQuery,
    setOnlyFavorites,
    setSearchQuery,
    setVisibleCount,
    showIneligible,

    visibleFavoriteCount,
  } = ctl;
  const [sheetOpen, setSheetOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const closeSheet = useCallback(() => {
    if (dialog.current?.close) dialog.current.close();
    else dialog.current?.removeAttribute("open");
    setSheetOpen(false);
  }, []);
  const cityLabel = ctl.selectedCities.length === 0 ? "Todas" : ctl.selectedCities.join(" + ");

  const copyButton = (
    <button
      type="button"
      onClick={() => void handleCopyTop50ForAi()}
      disabled={filteredTotal === 0}
      aria-label={copiedTop50Count !== null ? `Copiado: ${copiedTop50Count} imóveis` : "Copiar Top 50 para IA"}
      title="Copiar resumo em Markdown do Top 50 filtrado para enviar a outra IA"
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:h-8 sm:w-8 ${
        copiedTop50Count !== null
          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200"
          : "bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
      }`}
    >
      {copiedTop50Count !== null ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );

  const perfeito = (
    <Chip
      size="bar"
      active={isPerfeitoPresetActive}
      onClick={applyPerfeitoFilterPreset}
      title={
        isPerfeitoPresetActive
          ? "Desligar Perfeito e voltar aos filtros anteriores"
          : "Troca os filtros por: ar-condicionado · andar alto · ≤ R$ 4.500 · ≤ 25 min · não mobiliado · rua segura (desligar restaura os anteriores)"
      }
      icon={<Sparkles className="h-3.5 w-3.5" />}
    >
      Perfeito
    </Chip>
  );

  const favorites = (
    <button
      type="button"
      aria-pressed={onlyFavorites}
      aria-label={`Favoritos (${visibleFavoriteCount})`}
      title="Só favoritos (inclui alugados/desativados)"
      onClick={() => {
        setOnlyFavorites((v) => !v);
        setVisibleCount(30);
      }}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
        onlyFavorites ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-secondary"
      }`}
    >
      <Heart className={`h-3.5 w-3.5 ${onlyFavorites ? "fill-current" : "text-muted-foreground"}`} />
      <span className="hidden xl:inline">Favoritos</span>
    </button>
  );

  return (
    <div data-testid="filters-bar" className="rounded-xl border bg-card p-2.5 shadow-2xs sm:p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full min-w-0 items-center gap-2 md:w-auto md:flex-1">
          <details className="group relative" onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
          }} onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }
          }}>
            <summary className="flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-lg border bg-background px-3 text-xs font-semibold hover:bg-secondary" aria-label={`Cidade: ${cityLabel}`}>
              <MapPin className="size-3.5 text-muted-foreground" />
              {ctl.selectedCities.length > 1 ? `${ctl.selectedCities.length} cidades` : cityLabel}
              <ChevronDown className="size-3.5 text-muted-foreground group-open:rotate-180" />
            </summary>
            <div className="absolute left-0 z-40 mt-2 w-64 rounded-xl border bg-card p-3 shadow-lg">
              <p className="mb-2 text-xs text-muted-foreground">Selecione uma ou mais cidades</p>
              <CitySelector ctl={ctl} />
            </div>
          </details>
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(30);
              }}
              placeholder="Buscar bairro, rua ou condomínio…"
              aria-label="Buscar imóveis"
              className="h-9 w-full rounded-lg border bg-background pl-8 pr-7 text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-ring [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Limpar busca"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        <button type="button" aria-expanded={sheetOpen} aria-haspopup="dialog"
          onClick={() => { setSheetOpen(true); if (dialog.current?.showModal) dialog.current.showModal(); else dialog.current?.setAttribute("open", ""); }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90">
          <SlidersHorizontal className="size-3.5" /> Filtros
          {activeFilterPills.length > 0 && <span className="rounded-full bg-primary-foreground/20 px-1.5 text-[11px]">{activeFilterPills.length}</span>}
        </button>
        {favorites}
        <div className="ml-auto flex items-center gap-1.5">
          <SortSelect ctl={ctl} />
          <ViewToggle ctl={ctl} />
        </div>
      </div>

      {activeFilterPills.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t pt-2">
          {activeFilterPills.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={pill.onClear}
              aria-label={`Remover filtro ${pill.label}`}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-secondary px-2.5 text-[11px] font-medium text-foreground hover:bg-accent"
            >
              <span>{pill.label}</span>
              <X className="h-3 w-3 text-muted-foreground" />
            </button>
          ))}
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" />
            Limpar tudo
          </button>
        </div>
      )}

      <details className="group mt-1.5">
        <summary className="flex cursor-pointer list-none items-center gap-2 py-0.5 text-xs text-muted-foreground hover:text-foreground">
          <strong data-testid="results-status" className="text-foreground">{filteredTotal.toLocaleString("pt-BR")} imóveis</strong>
          <span className="ml-auto shrink-0 group-open:hidden">Atalhos e visões</span>
          <span className="ml-auto hidden group-open:inline">Recolher</span>
          <ChevronDown className="size-3.5 group-open:rotate-180" />
        </summary>
        <div className="mt-2 flex flex-col gap-2.5 border-t pt-2.5">
          <div className="flex flex-wrap gap-1.5" aria-label="Requisitos rápidos">
            {PINNED_OPTIONS.map((opt) => (
              <Chip
                key={opt.id}
                size="bar"
                icon={PINNED_ICONS[opt.id]}
                active={opt.isActive(filterState)}
                onClick={() => applyFilterPatch(opt.toggle(filterState))}
              >
                {opt.label}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {perfeito}
            {copyButton}
            {!showIneligible && !onlyIneligible && ineligibleActiveCount > 0 && (
              <button type="button" className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => applyFilterPatch({ onlyIneligible: true, showIneligible: true })}>
                {ineligibleActiveCount} retidos
              </button>
            )}
            <div className="ml-auto"><ViewsMenu ctl={ctl} /></div>
          </div>
        </div>
      </details>

      <dialog ref={dialog} aria-label="Filtros" onClose={() => setSheetOpen(false)}
        onClick={(e) => { if (e.target === e.currentTarget) closeSheet(); }}
        className="m-auto w-[min(36rem,96vw)] max-w-none rounded-2xl bg-card p-0 text-foreground shadow-xl backdrop:bg-black/40">
        {sheetOpen && <FilterSheet ctl={ctl} variant="inline" onClose={closeSheet} />}
      </dialog>
    </div>
  );
}
