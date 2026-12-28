"use client";

import { memo, type Dispatch, type SetStateAction } from "react";

import { isAwaitingDetailedAnswer, toPlainPreview } from "@/lib/chat-text";
import {
  getThumbPhotoUrl,
  handleImgError,
  PropertyCardPhotoShowcase,
} from "@/components/property-photo-showcase";
import { categorizePropertyFeatures } from "@/lib/scoring-engine";
import type { EvaluatedProperty } from "@/types/housing";
import {
  ExternalLink,
  Heart,
  Images,
  MapPin,
  MessageSquarePlus,
  Sparkles,
} from "lucide-react";

import {
  CITY_BADGE_INFO,
  FLOOR_RARITY_BADGES,
  getProviderStyle,
  MODERNITY_TIER_BADGES,
} from "@/components/portal/constants";
import { NeighborhoodResearchStrip } from "@/components/portal/neighborhood-research-strip";

import type { PropertyCardDTO } from "@/lib/property-query";
import type { PropertyQuestionItem, SamplePhoto } from "@/types/housing";

export interface PropertyCardProps {
  prop: PropertyCardDTO;
  cardIdx: number;
  isExpanded: boolean;
  isMapHighlighted: boolean;
  isNearViewport: boolean;
  isSelectedOnMap: boolean;
  isPinnedInChat: boolean;
  isFav: boolean;
  viewMode: "split" | "list" | "map";
  extraPhotos: SamplePhoto[] | undefined;
  extraDescription: string | undefined;
  qaList: PropertyQuestionItem[];
  setExpandedId: Dispatch<SetStateAction<string | null>>;
  setHoveredPropertyKey: Dispatch<SetStateAction<string | null>>;
  setSelectedMapPropertyKey: Dispatch<SetStateAction<string | null>>;
  setViewMode: Dispatch<SetStateAction<"split" | "list" | "map">>;
  setGalleryState: Dispatch<
    SetStateAction<{ property: EvaluatedProperty; initialIndex: number } | null>
  >;
  toggleFavorite: (key: string) => void;
  openChatForProperty: (key: string, scrollToMessages?: boolean) => void;
}

export const PropertyCard = memo(function PropertyCard({
  prop,
  cardIdx,
  isExpanded,
  isMapHighlighted,
  isNearViewport,
  isSelectedOnMap,
  isPinnedInChat,
  isFav,
  viewMode,
  extraPhotos,
  extraDescription,
  qaList,
  setExpandedId,
  setHoveredPropertyKey,
  setSelectedMapPropertyKey,
  setViewMode,
  setGalleryState,
  toggleFavorite,
  openChatForProperty,
}: PropertyCardProps) {
  const key = `${prop.provider}:${prop.id}`;
  const safeCardDomId = `property-card-${key.replace(/[^a-zA-Z0-9_-]/g, "-")}`;

  if (!isNearViewport) {
    return (
      <article
        key={key}
        id={safeCardDomId}
        data-card-index={cardIdx}
        onClick={() => setExpandedId(key)}
        style={{
          minHeight: viewMode === "split" ? "236px" : "248px",
        }}
        className="flex cursor-pointer items-center justify-between rounded-xl border bg-card/60 px-4 py-3 text-xs text-muted-foreground transition-colors hover:border-primary/40"
      >
        <span className="truncate font-semibold text-foreground">
          #{prop.overallRank ?? "—"} · {prop.neighborhood} ({prop.cityCode}) —{" "}
          {prop.street}
          {prop.streetNumber ? `, ${prop.streetNumber}` : ""}
        </span>
        <span className="shrink-0 font-mono font-bold text-primary">
          {prop.finalScore.toFixed(1)} pts · R${" "}
          {prop.totalMonthly.toLocaleString("pt-BR")}/mês
        </span>
      </article>
    );
  }

  const isDeactivated = prop.isActive === false;
  const fullPhotos =
    extraPhotos && extraPhotos!.length > prop.samplePhotos.length
      ? extraPhotos!
      : prop.samplePhotos;
  const totalGalleryCount = Math.max(
    fullPhotos.length,
    prop.photosCount || fullPhotos.length,
  );
  const propWithPhotos: EvaluatedProperty =
    fullPhotos !== prop.samplePhotos
      ? {
          ...prop,
          samplePhotos: fullPhotos,
          photosCount: totalGalleryCount,
          shortJustification: prop.shortJustification,
          narrativeJustification: prop.narrativeJustification,
          detailedJustification: prop.detailedJustification,
        }
      : prop;
  const tierBadge =
    MODERNITY_TIER_BADGES[prop.modernityTier] ??
    MODERNITY_TIER_BADGES.STANDARD!;
  const providerStyle = getProviderStyle(prop.provider);

  const rankTooltip = `Ranking Geral (todas as praças): #${prop.overallRank ?? "—"} · Ranking em ${prop.city}: #${prop.cityRank ?? "—"} · Ranking em ${prop.neighborhood}: #${prop.neighborhoodRank ?? "—"} (Nota do bairro: ${prop.neighborhoodDynamicScore.toFixed(2)}/10)`;

  const modernityTooltipParts: string[] = [
    `${tierBadge.label} (${prop.modernityScore}/100)`,
  ];
  if (prop.constructionYear) {
    modernityTooltipParts.push(`Construído em ${prop.constructionYear}`);
  }
  if (prop.condition) {
    modernityTooltipParts.push(prop.condition);
  }
  if (prop.doorman) {
    modernityTooltipParts.push(`Portaria: ${prop.doorman}`);
  }
  if (prop.positiveSignals && prop.positiveSignals.length > 0) {
    modernityTooltipParts.push(
      `Sinais positivos: ${prop.positiveSignals.join(", ")}`,
    );
  }
  if (prop.negativeSignals && prop.negativeSignals.length > 0) {
    modernityTooltipParts.push(
      `Sinais negativos: ${prop.negativeSignals.join(", ")}`,
    );
  }
  const modernityTooltip = modernityTooltipParts.join(" · ");

  const formatSignedPillar = (val: number) =>
    `${val >= 0 ? "+" : ""}${val.toFixed(2)}`;
  const scorePillarRows: { label: string; value: number; formatted: string }[] =
    [
      {
        label: "Bairro",
        value: prop.breakdown.neighborhoodPoints,
        formatted: formatSignedPillar(prop.breakdown.neighborhoodPoints),
      },
      {
        label: "Modernidade",
        value: prop.breakdown.modernityPoints,
        formatted: formatSignedPillar(prop.breakdown.modernityPoints),
      },
      {
        label: "Nuances",
        value: prop.breakdown.nuancesPoints,
        formatted: formatSignedPillar(prop.breakdown.nuancesPoints),
      },
      {
        label: "Orçamento",
        value: prop.breakdown.budgetPoints,
        formatted: formatSignedPillar(prop.breakdown.budgetPoints),
      },
      {
        label: "Mobília",
        value: prop.breakdown.furniturePoints,
        formatted: formatSignedPillar(prop.breakdown.furniturePoints),
      },
      {
        label: "Planta",
        value: prop.breakdown.areaPoints,
        formatted: formatSignedPillar(prop.breakdown.areaPoints),
      },
      {
        label: "Garagem",
        value: prop.breakdown.parkingPoints,
        formatted: formatSignedPillar(prop.breakdown.parkingPoints),
      },
      {
        label: "Segurança Rua",
        value: prop.breakdown.safetyPoints,
        formatted: formatSignedPillar(prop.breakdown.safetyPoints),
      },
      {
        label: "Logística",
        value: prop.breakdown.commutePoints,
        formatted: formatSignedPillar(prop.breakdown.commutePoints),
      },
      ...(prop.breakdown.cityPreferencePoints !== 0
        ? [
            {
              label: "Ajuste Praça",
              value: prop.breakdown.cityPreferencePoints,
              formatted: formatSignedPillar(
                prop.breakdown.cityPreferencePoints,
              ),
            },
          ]
        : []),
    ];
  const scoreBreakdownTooltipText = scorePillarRows
    .map((r) => `${r.label}: ${r.formatted}`)
    .join(" · ");

  const safeAreaM2 = Math.max(1, prop.areaM2);
  const safeTotalMonthly = Math.max(1, prop.totalMonthly);
  const totalPerM2 = Math.round(prop.totalMonthly / safeAreaM2);
  const rentPerM2 = Math.round(prop.rent / safeAreaM2);
  const condoPct = Math.round((prop.condoFee / safeTotalMonthly) * 100);
  const condoPerM2 = (prop.condoFee / safeAreaM2).toFixed(1);
  const priceTooltipLines: string[] = [
    `Pacote total: R$ ${totalPerM2}/m² (Aluguel: R$ ${rentPerM2}/m²)`,
    `Condomínio: ${condoPct}% do pacote mensal (R$ ${condoPerM2}/m²)`,
  ];
  if (prop.listedRent !== undefined) {
    priceTooltipLines.push(
      `Portal anunciava R$ ${prop.listedRent.toLocaleString("pt-BR")}, ajustado para R$ ${prop.rent.toLocaleString("pt-BR")} conforme descrição`,
    );
  }
  if (prop.salePrice) {
    const salePerM2 = Math.round(prop.salePrice / safeAreaM2).toLocaleString(
      "pt-BR",
    );
    const yieldPct = (((prop.rent * 12) / prop.salePrice) * 100).toFixed(2);
    priceTooltipLines.push(
      `Preço de venda: R$ ${prop.salePrice.toLocaleString("pt-BR")} (R$ ${salePerM2}/m² · Yield: ${yieldPct}% a.a.)`,
    );
  }
  const priceTooltipText = priceTooltipLines.join(" · ");

  return (
    <article
      key={key}
      id={safeCardDomId}
      data-card-index={cardIdx}
      onMouseEnter={() => setHoveredPropertyKey(key)}
      onMouseLeave={() =>
        setHoveredPropertyKey((prev) => (prev === key ? null : prev))
      }
      onClick={(e) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest?.('[data-card-stop-expand="true"]')) {
          return;
        }
        setExpandedId(isExpanded ? null : key);
      }}
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "0 248px",
      }}
      className={`cursor-pointer rounded-xl border bg-card transition-all hover:border-primary/40 ${
        isMapHighlighted
          ? "border-primary ring-2 ring-primary/35 shadow-md"
          : isDeactivated
            ? "opacity-75 border-rose-500/35"
            : !prop.eligible
              ? "opacity-65 border-dashed"
              : "shadow-2xs"
      }`}
    >
      <div className="flex flex-col gap-3 p-3 sm:gap-4 sm:p-4 md:flex-row md:items-start">
        {/* Prominent Photo Showcase (Bento Mosaic / Split / Cover + Lightbox Trigger) */}
        <PropertyCardPhotoShowcase
          property={propWithPhotos}
          compact={viewMode === "split"}
          isFavorite={isFav}
          onToggleFavorite={() => toggleFavorite(key)}
          onOpenGallery={(initialIndex) =>
            setGalleryState({
              property: propWithPhotos,
              initialIndex,
            })
          }
        />

        {/* Main Details */}
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-xs font-bold tracking-wider ${
                  CITY_BADGE_INFO[prop.cityCode].className
                }`}
              >
                {CITY_BADGE_INFO[prop.cityCode].ufLabel}
              </span>
              <span className="font-mono text-[11px] text-muted-foreground">
                <span
                  data-testid="property-rank-badge"
                  title={rankTooltip}
                  className="cursor-help underline decoration-muted-foreground/35 decoration-dotted underline-offset-2"
                >
                  #{prop.cityRank ?? "—"} em {prop.cityCode}
                </span>
                {prop.commuteLabel
                  ? ` · ${prop.commuteLabel} do Nu`
                  : prop.commuteMinutes !== undefined &&
                      prop.commuteMinutes !== null
                    ? ` · ${prop.commuteMinutes} min do Nu`
                    : ""}
                {prop.listingAgeLabel ? (
                  <span
                    title={
                      prop.firstPublicationAgeLabel
                        ? `Republicado; primeira publicação ${prop.firstPublicationAgeLabel.toLowerCase()}`
                        : undefined
                    }
                  >
                    {` · 🕒 ${prop.listingAgeLabel}`}
                    {prop.firstPublicationAgeLabel ? " (republicado)" : ""}
                  </span>
                ) : null}
              </span>
              {isDeactivated && (
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/50 bg-rose-500/15 px-2 py-0.5 text-[11px] sm:px-2.5 sm:text-xs font-bold text-rose-800 dark:text-rose-200">
                  <span>Desativado / Alugado</span>
                  {prop.deactivatedAt && (
                    <span className="font-mono text-[10px] font-normal opacity-90">
                      (
                      {new Date(prop.deactivatedAt).toLocaleDateString("pt-BR")}
                      )
                    </span>
                  )}
                </span>
              )}
              <span
                data-testid="modernity-tier-badge"
                title={modernityTooltip}
                className={`inline-flex cursor-help items-center gap-1 sm:gap-1.5 rounded-md border px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-medium ${tierBadge.className}`}
              >
                <span
                  aria-hidden="true"
                  className={`text-[10px] leading-none ${tierBadge.dotClassName}`}
                >
                  ●
                </span>
                <span className="sm:hidden">{tierBadge.shortLabel}</span>
                <span className="hidden sm:inline">{tierBadge.label}</span>
                <span className="font-mono text-[10px] sm:text-[11px] text-muted-foreground">
                  <span className="sm:hidden">({prop.modernityScore})</span>
                  <span className="hidden sm:inline">
                    ({prop.modernityScore}/100)
                  </span>
                </span>
              </span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(key);
              }}
              aria-label={
                isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"
              }
              title={isFav ? "Remover dos favoritos" : "Salvar nos favoritos"}
              className={`hidden sm:inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold transition-colors ${
                isFav
                  ? "border-rose-500/40 bg-rose-500/12 text-rose-600 dark:text-rose-300"
                  : "bg-background text-muted-foreground hover:bg-secondary hover:text-rose-500"
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  isFav ? "fill-rose-500 text-rose-500" : ""
                }`}
              />
            </button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-3 sm:gap-y-1.5">
            <div className="min-w-0 sm:min-w-[180px] sm:flex-1">
              <h3 className="text-sm sm:text-base font-bold leading-snug">
                {prop.neighborhood} — {prop.street}
                {prop.streetNumber ? `, ${prop.streetNumber}` : ""}
              </h3>
              <p className="text-xs text-muted-foreground">
                {prop.condominiumName ? (
                  <>
                    <span className="sm:hidden">{prop.condominiumName} · </span>
                    <span className="hidden sm:inline">
                      Condomínio {prop.condominiumName} ·{" "}
                    </span>
                  </>
                ) : null}
                {prop.areaM2} m² ·{" "}
                <span className="sm:hidden">
                  {prop.bedrooms}q{prop.suites > 0 ? ` (${prop.suites}s)` : ""}{" "}
                  · {prop.bathrooms}b · {prop.parkingSpaces}v · Mob:{" "}
                  {prop.furnitureTier === "FULLY_FURNISHED" ? "Sim" : "Não"}
                </span>
                <span className="hidden sm:inline">
                  {prop.bedrooms} quarto(s)
                  {prop.suites > 0 ? ` (${prop.suites} suíte)` : ""} ·{" "}
                  {prop.bathrooms} banheiro(s) · {prop.parkingSpaces} vaga(s) ·
                  Mobiliado:{" "}
                  {prop.furnitureTier === "FULLY_FURNISHED" ? "Sim" : "Não"}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 rounded-lg border bg-muted/40 px-2.5 py-1.5 sm:block sm:max-w-full sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:text-right">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:justify-end">
                <span
                  tabIndex={0}
                  data-testid="score-breakdown-badge"
                  data-card-stop-expand="true"
                  title={scoreBreakdownTooltipText}
                  className="group/score relative inline-flex cursor-help items-baseline font-mono text-base sm:text-lg font-bold text-primary underline decoration-primary/35 decoration-dotted underline-offset-4 focus:outline-none"
                >
                  <span>{prop.finalScore.toFixed(1)} pts</span>
                  <span
                    role="tooltip"
                    data-testid="score-breakdown-tooltip"
                    className="pointer-events-none invisible absolute right-0 top-full z-30 mt-1.5 w-56 rounded-lg border bg-popover p-2.5 text-left font-sans text-[11px] font-normal text-popover-foreground opacity-0 shadow-lg transition-opacity group-hover/score:visible group-hover/score:opacity-100 group-focus-within/score:visible group-focus-within/score:opacity-100 group-focus/score:visible group-focus/score:opacity-100"
                  >
                    <span className="mb-1 block border-b pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Nota Final ({prop.finalScore.toFixed(1)} pts)
                    </span>
                    <span className="grid grid-cols-1 gap-0.5">
                      {scorePillarRows.map((row) => (
                        <span
                          key={row.label}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="text-muted-foreground">
                            {row.label}
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              row.value > 0
                                ? "text-emerald-700 dark:text-emerald-400"
                                : row.value < 0
                                  ? "text-rose-700 dark:text-rose-400"
                                  : "text-muted-foreground"
                            }`}
                          >
                            {row.formatted}
                          </span>
                        </span>
                      ))}
                    </span>
                  </span>
                </span>
                <span
                  tabIndex={0}
                  data-testid="monthly-price-badge"
                  data-card-stop-expand="true"
                  title={priceTooltipText}
                  className="group/price relative inline-flex cursor-help flex-wrap items-baseline gap-1.5 font-mono text-sm sm:text-base font-bold focus:outline-none"
                >
                  <span>
                    R$ {prop.totalMonthly.toLocaleString("pt-BR")}/mês
                  </span>
                  <span
                    data-testid="price-per-m2-pill"
                    title={priceTooltipText}
                    className="rounded border bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground"
                  >
                    R$ {totalPerM2}/m²
                  </span>
                  <span
                    role="tooltip"
                    data-testid="price-metrics-tooltip"
                    className="pointer-events-none invisible absolute right-0 top-full z-30 mt-1.5 w-72 rounded-lg border bg-popover p-2.5 text-left font-sans text-[11px] font-normal text-popover-foreground opacity-0 shadow-lg transition-opacity group-hover/price:visible group-hover/price:opacity-100 group-focus-within/price:visible group-focus-within/price:opacity-100 group-focus/price:visible group-focus/price:opacity-100"
                  >
                    {priceTooltipLines.map((line) => (
                      <span
                        key={line}
                        className="block leading-snug text-popover-foreground"
                      >
                        {line}
                      </span>
                    ))}
                  </span>
                </span>
              </div>
              <p className="w-full sm:w-auto text-[10.5px] sm:text-[11px] text-muted-foreground font-mono">
                Alug R$ {prop.rent.toLocaleString("pt-BR")} + Cond R${" "}
                {prop.condoFee.toLocaleString("pt-BR")} + IPTU R${" "}
                {prop.iptu.toLocaleString("pt-BR")}
                {prop.listedIptu !== undefined && (
                  <span
                    title={`Estimado em ~R$ 2,50/m²; portal informa R$ ${prop.listedIptu.toLocaleString("pt-BR")}`}
                  >
                    {" "}
                    (est.)
                  </span>
                )}
              </p>
            </div>
          </div>

          {isExpanded && prop.neighborhoodResearch && (
            <NeighborhoodResearchStrip
              summary={prop.neighborhoodResearch}
              neighborhood={prop.neighborhood}
            />
          )}

          {!prop.eligible && prop.exclusionReason && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/12 px-2.5 py-1.5 text-xs font-medium text-rose-800 dark:border-rose-400/35 dark:bg-rose-950/35 dark:text-rose-200">
              <span className="mr-1 font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                Retido pelas barreiras:
              </span>
              <span>{prop.exclusionReason}</span>
            </div>
          )}

          {/* Focused Key Tags: Fortnite Floor Rarity Badge + Green & Red Pills */}
          <div className="flex flex-wrap gap-1.5 pt-0.5 text-xs font-semibold">
            {prop.cardTags.floorTag ? (
              <span
                className={`rounded-md border px-2.5 py-0.5 ${
                  FLOOR_RARITY_BADGES[prop.cardTags.floorTag.rarity].className
                }`}
              >
                {prop.cardTags.floorTag.label}
              </span>
            ) : isExpanded && (
              <span className="rounded-md border border-dashed border-muted-foreground/35 bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                Andar não informado
              </span>
            )}
            {prop.cardTags.greenTags.slice(0, isExpanded ? undefined : 1).map((tag) => (
              <span
                key={`green-${tag}`}
                className="rounded-md border border-emerald-600/30 bg-emerald-500/12 px-2.5 py-0.5 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-200"
              >
                {tag}
              </span>
            ))}
            {prop.cardTags.warningTags.map((tag) => (
              <span
                key={`warn-${tag}`}
                className="rounded-md border border-amber-600/30 bg-amber-500/12 px-2.5 py-0.5 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200"
              >
                {tag}
              </span>
            ))}
            {prop.cardTags.redTags.map((tag) => (
              <span
                key={`red-${tag}`}
                className="rounded-md border border-rose-600/30 bg-rose-500/12 px-2.5 py-0.5 text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-200"
              >
                {tag}
              </span>
            ))}
          </div>

          {/* Action Row */}
          <div className="flex flex-col gap-1.5 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2">
            <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
              {fullPhotos.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setGalleryState({
                      property: propWithPhotos,
                      initialIndex: 0,
                    });
                  }}
                  className="hidden sm:inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:bg-secondary"
                >
                  <Images className="h-3.5 w-3.5 text-primary" />
                  Galeria ({totalGalleryCount})
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (viewMode === "list") {
                    setViewMode("split");
                  }
                  setSelectedMapPropertyKey(key);
                }}
                title="Localizar e destacar este imóvel no mapa interativo"
                aria-label="Ver no mapa"
                className={`inline-flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors sm:px-2.5 ${
                  isSelectedOnMap
                    ? "border-primary bg-primary/15 text-primary font-semibold"
                    : "bg-background hover:bg-secondary"
                }`}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
              </button>
              {(() => {
                const count = qaList.length;
                const lastQa = qaList.at(-1);
                const isPending = qaList.some(
                  (q) => q.status === "pending" || isAwaitingDetailedAnswer(q),
                );
                const title = lastQa
                  ? `${lastQa.question}${lastQa.answer ? ` — ${toPlainPreview(lastQa.answer, 140)}` : " (analisando…)"}`
                  : "Perguntar sobre este imóvel no Assistente";
                return (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openChatForProperty(key, count > 0);
                    }}
                    title={title}
                    aria-label={
                      count > 0
                        ? `Abrir conversa deste imóvel (${count} ${count === 1 ? "mensagem" : "mensagens"})`
                        : "Perguntar sobre este imóvel"
                    }
                    className={`relative inline-flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition-colors sm:px-2.5 ${
                      isPinnedInChat || count > 0
                        ? "border-purple-500/40 bg-purple-500/12 text-purple-800 dark:border-purple-400/40 dark:bg-purple-500/20 dark:text-purple-200"
                        : "bg-background hover:bg-secondary"
                    }`}
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5 shrink-0 text-purple-600 dark:text-purple-400" />
                    <span className="truncate">Perguntar</span>
                    {count > 0 && (
                      <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-purple-600 px-1 font-mono text-[10px] font-bold leading-none text-white">
                        {count}
                      </span>
                    )}
                    {isPending && (
                      <span
                        aria-hidden="true"
                        className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-card bg-amber-500 animate-pulse"
                      />
                    )}
                  </button>
                );
              })()}
            </div>

            <div className="grid grid-cols-2 gap-1.5 sm:flex sm:items-center sm:gap-2">
              {prop.alsoListedOn && prop.alsoListedOn.length > 0 && (
                <span
                  data-testid="also-listed-on-badge"
                  title={`Também anunciado em: ${prop.alsoListedOn.join(", ")}`}
                  className="inline-flex items-center rounded-md border border-dashed border-muted-foreground/40 bg-muted/40 px-2 py-1 text-[11px] font-medium text-muted-foreground"
                >
                  Também anunciado em: {prop.alsoListedOn.join(", ")}
                </span>
              )}
              <a
                href={prop.url}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 sm:px-3 sm:py-1 text-xs font-semibold transition-colors ${providerStyle.cardClassName}`}
              >
                <span className="truncate">Abrir no {providerStyle.label}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            </div>
          </div>

        </div>
      </div>

      {/* Expanded Drawer: Score Breakdown + Detailed Justification + Photo Gallery */}
      {isExpanded && (
        <div
          data-card-stop-expand="true"
          className="cursor-default border-t bg-muted/30 p-4 space-y-4"
        >
          <div className="rounded-lg border bg-card p-3.5 space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Análise & Trade-offs da Escolha
            </h4>
            {prop.shortJustification && (
              <ProsAndCons justification={prop.shortJustification} />
            )}
            <p className="text-xs leading-relaxed text-foreground">
              {prop.narrativeJustification || "Carregando análise completa…"}
            </p>
            <details className="group rounded-lg border bg-background/60 p-3 text-xs">
              <summary className="cursor-pointer font-semibold text-muted-foreground hover:text-foreground">
                Ver memória de cálculo e notas quebradas
              </summary>
              <div className="mt-2.5 space-y-2">
                <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                  <span className="rounded bg-secondary px-2 py-0.5">
                    Bairro: +{prop.breakdown.neighborhoodPoints}
                  </span>
                  <span className="rounded bg-secondary px-2 py-0.5">
                    Modernidade: +{prop.breakdown.modernityPoints}
                  </span>
                  <span className="rounded bg-secondary px-2 py-0.5">
                    Nuances:{" "}
                    {prop.breakdown.nuancesPoints >= 0
                      ? `+${prop.breakdown.nuancesPoints}`
                      : prop.breakdown.nuancesPoints}
                  </span>
                  <span className="rounded bg-secondary px-2 py-0.5">
                    Orçamento:{" "}
                    {prop.breakdown.budgetPoints >= 0
                      ? `+${prop.breakdown.budgetPoints}`
                      : prop.breakdown.budgetPoints}
                  </span>
                  <span className="rounded bg-secondary px-2 py-0.5">
                    Mobília:{" "}
                    {prop.breakdown.furniturePoints >= 0
                      ? `+${prop.breakdown.furniturePoints}`
                      : prop.breakdown.furniturePoints}
                  </span>
                  <span className="rounded bg-secondary px-2 py-0.5">
                    Planta:{" "}
                    {prop.breakdown.areaPoints >= 0
                      ? `+${prop.breakdown.areaPoints}`
                      : prop.breakdown.areaPoints}
                  </span>
                  <span className="rounded bg-secondary px-2 py-0.5">
                    Garagem:{" "}
                    {prop.breakdown.parkingPoints >= 0
                      ? `+${prop.breakdown.parkingPoints}`
                      : prop.breakdown.parkingPoints}
                  </span>
                  <span className="rounded bg-secondary px-2 py-0.5">
                    Segurança Rua:{" "}
                    {prop.breakdown.safetyPoints >= 0
                      ? `+${prop.breakdown.safetyPoints}`
                      : prop.breakdown.safetyPoints}
                  </span>
                  <span className="rounded bg-secondary px-2 py-0.5">
                    Logística:{" "}
                    {prop.breakdown.commutePoints >= 0
                      ? `+${prop.breakdown.commutePoints}`
                      : prop.breakdown.commutePoints}
                  </span>
                  <span className="rounded bg-secondary px-2 py-0.5">
                    Ajuste Praça:{" "}
                    {prop.breakdown.cityPreferencePoints >= 0
                      ? `+${prop.breakdown.cityPreferencePoints}`
                      : prop.breakdown.cityPreferencePoints}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {prop.detailedJustification ||
                    "Carregando memória de cálculo…"}
                </p>
              </div>
            </details>
          </div>

          {fullPhotos.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Fotos Internas Raspadas ({fullPhotos.length}{" "}
                  {fullPhotos.length === 1 ? "foto" : "fotos"}
                  {totalGalleryCount > fullPhotos.length
                    ? ` · de ${totalGalleryCount} no anúncio`
                    : ""}
                  )
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setGalleryState({
                      property: propWithPhotos,
                      initialIndex: 0,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs font-semibold text-primary hover:bg-secondary"
                >
                  <Images className="h-3.5 w-3.5" />
                  Abrir Galeria em Tela Cheia ({totalGalleryCount})
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
                {fullPhotos.slice(0, 12).map((ph, idx) => (
                  <button
                    key={`${ph.url}-${idx}`}
                    type="button"
                    onClick={() =>
                      setGalleryState({
                        property: propWithPhotos,
                        initialIndex: idx,
                      })
                    }
                    className="group relative block h-44 w-full cursor-zoom-in overflow-hidden rounded-lg border bg-muted text-left"
                  >
                    <img
                      src={getThumbPhotoUrl(ph.url)}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImgError(e, ph.url)}
                      alt={ph.room ?? `Foto ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    />
                    <span className="absolute bottom-2 left-2 rounded bg-slate-950/80 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                      {ph.room ?? `Foto ${idx + 1}`}
                    </span>
                  </button>
                ))}
              </div>
              {fullPhotos.length > 12 && (
                <button
                  type="button"
                  onClick={() =>
                    setGalleryState({
                      property: propWithPhotos,
                      initialIndex: 12,
                    })
                  }
                  className="w-full rounded-lg border border-dashed bg-background/70 py-2 text-center text-xs font-semibold text-primary hover:bg-secondary"
                >
                  Ver todas as {totalGalleryCount} fotos na galeria em tela
                  cheia (+{fullPhotos.length - 12} fotos)
                </button>
              )}
            </div>
          )}

          {(() => {
            const resolvedDescription =
              extraDescription ?? prop.description ?? prop.generatedDescription;
            if (!resolvedDescription) return null;
            return (
              <div className="space-y-1">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {extraDescription || prop.description
                    ? "Descrição Original do Anúncio"
                    : "Descrição do Imóvel"}
                </h4>
                <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-line">
                  {resolvedDescription}
                </p>
              </div>
            );
          })()}

          {/* Rich Nuances Metadata Grid (Deduplicated & Normalized) */}
          {(() => {
            const { interiorFeatures, condoFeatures } =
              categorizePropertyFeatures(prop);
            return (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                {interiorFeatures.length > 0 && (
                  <div className="rounded-lg border bg-card p-3 space-y-1.5">
                    <h5 className="font-bold text-[11px] uppercase tracking-wider text-muted-foreground">
                      Conforto, Luz & Praticidade
                    </h5>
                    <div className="flex flex-wrap gap-1">
                      {interiorFeatures.map((item) => (
                        <span
                          key={item}
                          className="rounded bg-secondary px-2 py-0.5 text-[11px]"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {condoFeatures.length > 0 && (
                  <div className="rounded-lg border bg-card p-3 space-y-1.5">
                    <h5 className="font-bold text-[11px] uppercase tracking-wider text-muted-foreground">
                      Condomínio & Instalações
                    </h5>
                    <div className="flex flex-wrap gap-1">
                      {condoFeatures.map((item) => (
                        <span
                          key={item}
                          className="rounded bg-secondary px-2 py-0.5 text-[11px]"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {prop.placesNearby.length > 0 && (
                  <div className="rounded-lg border bg-card p-3 space-y-1.5">
                    <h5 className="font-bold text-[11px] uppercase tracking-wider text-muted-foreground">
                      Pontos Próximos ({prop.placesNearby.length})
                    </h5>
                    <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
                      {prop.placesNearby.map((pl, idx) => (
                        <span
                          key={`${pl.name}-${idx}`}
                          className={`rounded px-2 py-0.5 text-[11px] ${
                            pl.type === "PARK_OR_GREEN_AREA"
                              ? "bg-emerald-500/12 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200 font-medium"
                              : pl.type === "SHOPPING_MALL" ||
                                  pl.type === "ESTACAO_METRO_OU_TREM"
                                ? "bg-primary/15 text-primary font-medium"
                                : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {pl.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </article>
  );
});

/** Prós & Ressalvas split of the short justification; details-only (the list payload omits it). */
function ProsAndCons({ justification }: { justification: string }) {
  const text = justification.trim();
  let prosText = text;
  let consText = "";

  if (text.includes("\n")) {
    const [firstLine, ...restLines] = text.split("\n");
    prosText = (firstLine ?? "").trim();
    consText = restLines
      .join(" ")
      .trim()
      .replace(/^(?:Por outro lado|Em contrapartida),/i, "")
      .trimStart();
  } else {
    const legacyIdx = text.search(
      /(?:Por outro lado|Em contrapartida),/,
    );
    if (legacyIdx > 0) {
      prosText = text.slice(0, legacyIdx).trim();
      consText = text
        .slice(legacyIdx)
        .trim()
        .replace(/^(?:Por outro lado|Em contrapartida),/i, "")
        .trimStart();
    } else {
      // Find sentence boundary after the em-dash (—) so abbreviations like "próx." never split the sentence
      const dashPos = text.indexOf("—");
      const dotAfterDash =
        dashPos !== -1 ? text.indexOf(". ", dashPos) : -1;
      if (dotAfterDash !== -1) {
        prosText = text.slice(0, dotAfterDash + 1).trim();
        consText = text.slice(dotAfterDash + 2).trim();
      }
    }
  }

  if (consText) {
    consText = consText.charAt(0).toUpperCase() + consText.slice(1);
  }

  if (!consText) {
    return (
      <p className="text-xs leading-relaxed text-muted-foreground pt-0.5">
        {prosText}
      </p>
    );
  }

  return (
    <div className="space-y-1 pt-0.5 text-xs leading-relaxed">
      <p className="text-muted-foreground">
        <span className="mr-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
          Prós:
        </span>
        {prosText}
      </p>
      <p className="text-muted-foreground">
        <span className="mr-1.5 font-semibold text-rose-700 dark:text-rose-400">
          Ressalvas:
        </span>
        {consText}
      </p>
    </div>
  );
}
