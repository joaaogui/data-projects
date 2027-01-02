"use client";

import { useEffect, useState } from "react";
import { ThemeToggle } from "@data-projects/ui";
import {
  Radar,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";

import type { PortalController } from "@/components/portal/use-portal-controller";

export function PortalHeader({ ctl }: { ctl: PortalController }) {
  const {
    meta,
    recentListingsCount,
    scrapeStatus,
    setShowScrapeDrawer,
    setShowSlidersDrawer,
    showScrapeDrawer,
    showSlidersDrawer,
  } = ctl;
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const stale = meta.updatedAt && now - Date.parse(meta.updatedAt) > 36 * 3600_000;
  return (
    <>
      {/* Compact Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 shadow-xs sm:gap-3 sm:px-4 sm:py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm sm:h-9 sm:w-9">
            <svg
              viewBox="0 0 32 32"
              aria-hidden="true"
              className="h-4.5 w-4.5 sm:h-5.5 sm:w-5.5"
            >
              <path
                d="M6.5 15.5A9.5 9.5 0 0 1 25.5 15.5"
                fill="none"
                stroke="#E9D5FF"
                strokeOpacity="0.5"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <path
                d="M7 16.5L12 14V25H7V16.5Z"
                fill="#D8B4FE"
                fillOpacity="0.85"
              />
              <path
                d="M11.5 11.5L16 7L20.5 11.5V25H11.5V11.5Z"
                fill="#FFFFFF"
              />
              <path
                d="M20.5 14.5L25 16.5V25H20.5V14.5Z"
                fill="#C084FC"
                fillOpacity="0.9"
              />
              <rect
                x="13.5"
                y="12.5"
                width="2"
                height="2"
                rx="0.5"
                fill="#6B21A8"
              />
              <rect
                x="16.5"
                y="12.5"
                width="2"
                height="2"
                rx="0.5"
                fill="#6B21A8"
              />
              <rect
                x="13.5"
                y="16"
                width="2"
                height="2"
                rx="0.5"
                fill="#6B21A8"
              />
              <rect
                x="16.5"
                y="16"
                width="2"
                height="2"
                rx="0.5"
                fill="#6B21A8"
              />
              <rect
                x="14.75"
                y="20"
                width="2.5"
                height="5"
                rx="0.75"
                fill="#581C87"
              />
              <circle cx="16" cy="5.25" r="1.5" fill="#FDE047" />
              <path
                d="M5.5 25H26.5"
                stroke="#FFFFFF"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="shrink-0 text-sm font-bold tracking-tight sm:text-lg">
                Housing
              </h1>
              {meta.updatedAt && (
                <span
                  role={stale ? "status" : undefined}
                  aria-label={`${stale ? "Base desatualizada (> 36 h): " : "Base: "}${meta.totalCount.toLocaleString("pt-BR")} imóveis`}
                  title={`Atualizado em ${new Date(meta.updatedAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })} · ${meta.totalCount.toLocaleString("pt-BR")} imóveis${recentListingsCount > 0 ? ` (${recentListingsCount} novos)` : ""}`}
                  className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground"
                >
                  <span
                    className={`inline-flex h-2.5 w-2.5 shrink-0 rounded-full ${
                      stale ? "bg-amber-500 ring-2 ring-amber-500/25" : "bg-emerald-500 ring-2 ring-emerald-500/25"
                    }`}
                  />
                  <span className="truncate tabular-nums">
                    {new Date(meta.updatedAt).toLocaleString("pt-BR", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "America/Sao_Paulo",
                    })}
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:flex-wrap sm:gap-1.5">
        {(() => {
          const isRunning = scrapeStatus.status === "running";
          const isWaitingOffline = isRunning && scrapeStatus.workerAvailable === false;
          const isActivelyRunning = isRunning && !isWaitingOffline;
          return (
            <button
              type="button"
              onClick={() => setShowScrapeDrawer((v) => !v)}
              title={
                isWaitingOffline
                  ? "Scrape na fila — aguardando o worker (AVELL) ficar online"
                  : "Atualizar Anúncios e Verificar Disponibilidade (Scrape)"
              }
              aria-label="Atualizar Anúncios e Verificar Disponibilidade (Scrape)"
              aria-expanded={showScrapeDrawer}
              className={`inline-flex h-9 w-9 sm:w-auto sm:h-8 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-all sm:px-2.5 ${
                isActivelyRunning
                  ? "border-amber-500/60 bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-2 ring-amber-500/30"
                  : isWaitingOffline
                    ? "border-border bg-secondary text-muted-foreground hover:bg-muted"
                    : showScrapeDrawer
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-secondary"
              }`}
            >
              {isActivelyRunning ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Radar className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {isActivelyRunning
                  ? "Atualizando Base..."
                  : isWaitingOffline
                    ? "Na fila (offline)"
                    : "Atualizar Anúncios"}
              </span>
              {isActivelyRunning && (
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              )}
            </button>
          );
        })()}
          <button
            type="button"
            onClick={() => setShowSlidersDrawer((v) => !v)}
            title="Calibrador de Critérios e Pesos"
            aria-label="Calibrador de Critérios e Pesos"
            aria-pressed={showSlidersDrawer}
            className={`inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg border transition-all ${
              showSlidersDrawer
                ? "border-primary bg-primary/15 text-primary ring-2 ring-primary/40"
                : "bg-secondary text-secondary-foreground hover:bg-accent"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
          <span className="portal-header-theme inline-flex"><ThemeToggle /></span>
          <a
            href="https://joaog.site"
            title="Voltar para joaog.site"
            aria-label="Voltar para joaog.site"
            className="inline-flex h-9 w-9 sm:w-auto sm:h-8 shrink-0 items-center justify-center rounded-lg border bg-background text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-secondary sm:px-2.5"
          >
            <span className="sm:hidden">←</span>
            <span className="hidden sm:inline">← joaog.site</span>
          </a>
        </div>
      </header>
    </>
  );
}
