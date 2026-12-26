"use client";

import { useState } from "react";

import type { AccountError, KingshotAccountResponse, KingshotHero } from "@/lib/types";

type Props = {
  initialAccount?: KingshotAccountResponse;
  initialError?: AccountError;
};

function number(value: unknown): string {
  return typeof value === "number" ? new Intl.NumberFormat("en-US").format(value) : "—";
}

function sourceAge(account: KingshotAccountResponse): string {
  if (account.ageSeconds === null) return "Source age unavailable";
  if (account.ageSeconds < 60) return "Source updated less than a minute ago";
  const minutes = Math.floor(account.ageSeconds / 60);
  if (minutes < 60) return `Source updated ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return `Source updated ${hours}h ${minutes % 60}m ago`;
}

function compact(value: unknown): string {
  if (value === null || value === undefined || value === "") return "Not reported";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return `${value.length} entries`;
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => typeof item === "string" || typeof item === "number")
      .slice(0, 4)
      .map(([key, item]) => `${key.replaceAll("_", " ")}: ${item}`);
    return entries.length ? entries.join(" · ") : "Data available";
  }
  return "Not reported";
}

function timestamp(value: string): string {
  return `${value.slice(0, 16).replace("T", " ")} UTC`;
}

function RankList({ ranks }: { ranks?: Record<string, number | string | null> }) {
  const entries = Object.entries(ranks ?? {}).filter(([, value]) => value !== null);
  if (!entries.length) return <p className="quiet">Rank data was not returned for this profile.</p>;
  return (
    <dl className="rank-list">
      {entries.map(([key, value]) => (
        <div key={key}><dt>{key.replaceAll("_", " ")}</dt><dd>{compact(value)}</dd></div>
      ))}
    </dl>
  );
}

export function AccountDashboard({ initialAccount, initialError }: Props) {
  const [account, setAccount] = useState(initialAccount);
  const [error, setError] = useState(initialError);
  const [refreshing, setRefreshing] = useState(false);
  const player = account?.player;

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    setError(undefined);
    try {
      const response = await fetch("/api/account?refresh=1", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) {
        setError(body.error ?? { code: "REQUEST_FAILED", message: "Refresh failed." });
      } else {
        setAccount(body as KingshotAccountResponse);
      }
    } catch {
      setError({ code: "NETWORK_ERROR", message: "Could not reach the dashboard. Try again." });
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <main id="main-content" className="page-shell">
      <header className="masthead">
        <div className="brand-lockup"><span className="brand-mark">K</span><span>FIELD NOTES <i>/</i> KINGSHOT</span></div>
        <span className="read-only"><span /> PRIVATE ACCOUNT VIEW</span>
      </header>

      <section className="hero">
        <div>
          <p className="eyebrow">GOVERNOR DOSSIER <span>01 — PROFILE</span></p>
          <h1>Account<br /><em>status.</em></h1>
          <p className="intro">A snapshot of your city and progression, gathered from the player stats service.</p>
        </div>
        <div className="hero-stamp" aria-hidden="true"><span>READ</span><strong>ONLY</strong><small>FIELD REPORT</small></div>
      </section>

      {error && (
        <section className="notice" role="status">
          <div><strong>{error.code === "CONFIGURATION_MISSING" ? "Connect your profile" : "Profile unavailable"}</strong><p>{error.message}</p></div>
          <button className="button button-dark" onClick={refresh} disabled={refreshing}>{refreshing ? "Checking…" : "Try again"}</button>
        </section>
      )}

      {player ? (
        <>
          <section className="identity-card">
            <div className="identity-symbol" aria-hidden="true">{(player.nick_name?.[0] ?? "G").toUpperCase()}</div>
            <div className="identity-main">
              <p className="eyebrow">GOVERNOR {player.governor_id ?? "PROFILE"}</p>
              <h2>{player.nick_name ?? "Unknown Governor"}</h2>
              <p className="identity-meta">Kingdom {player.kid ?? "—"}{player.alliance?.name ? ` · ${player.alliance.name}` : ""}{player.alliance?.abbr ? ` [${player.alliance.abbr}]` : ""}</p>
            </div>
            <button className="button button-dark" onClick={refresh} disabled={refreshing}>{refreshing ? "Refreshing…" : "↻ Refresh profile"}</button>
          </section>

          <section className="metrics-grid" aria-label="Player overview">
            <article className="metric-card"><span>Town Center</span><strong>{number(player.town_center_level)}</strong><small>BUILDING LEVEL</small></article>
            <article className="metric-card metric-card-highlight"><span>Total power</span><strong>{number(player.power)}</strong><small>GOVERNOR POWER</small></article>
            <article className="metric-card"><span>VIP level</span><strong>{number(player.vip)}</strong><small>ACCOUNT STATUS</small></article>
            <article className="metric-card"><span>Alliance rank</span><strong className="rank-value">{player.alliance?.rank_label ?? "—"}</strong><small>{player.alliance?.abbr ?? "ALLIANCE"}</small></article>
          </section>

          <section className="details-grid">
            <article className="report-panel hero-panel">
              <div className="panel-heading"><div><p className="eyebrow">ROSTER</p><h3>Heroes</h3></div><span className="panel-index">A / 04</span></div>
              {player.heroes?.length ? (
                <div className="hero-list">
                  {player.heroes.slice(0, 12).map((hero: KingshotHero, index: number) => (
                    <div className="hero-row" key={`${hero.id ?? hero.name ?? "hero"}-${index}`}>
                      <span className="hero-number">{String(index + 1).padStart(2, "0")}</span>
                      <span className="hero-name">{hero.name ?? `Hero ${index + 1}`}</span>
                      <span className="hero-level">Lv. {hero.level ?? "—"}</span>
                      <span className="hero-stars">{hero.star ? `★ ${hero.star}` : "—"}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="quiet">No hero data was included in the latest profile response.</p>}
            </article>

            <article className="report-panel rank-panel">
              <div className="panel-heading"><div><p className="eyebrow">STANDINGS</p><h3>Rank signals</h3></div><span className="panel-index">B / 04</span></div>
              <RankList ranks={player.ranks} />
              <div className="subsection"><span>Governor ID</span><strong>{player.governor_id ?? "—"}</strong></div>
            </article>

            <article className="report-panel gear-panel">
              <div className="panel-heading"><div><p className="eyebrow">EQUIPMENT</p><h3>Governor gear</h3></div><span className="panel-index">C / 04</span></div>
              <div className="data-block"><span>GEAR</span><p>{compact(player.gov_gear)}</p></div>
              <div className="data-block"><span>TROOP TIERS</span><p>{player.troops ? `Infantry ${player.troops.infantry?.tier ?? "—"} · Cavalry ${player.troops.cavalry?.tier ?? "—"} · Archer ${player.troops.archer?.tier ?? "—"}` : "Not reported"}</p></div>
              {player.troops && <div className="data-block"><span>TRUEGOLD</span><p>{["infantry", "cavalry", "archer"].map((kind) => {
                const troop = player.troops?.[kind as "infantry" | "cavalry" | "archer"];
                return troop?.truegold ? `${kind} TG ${troop.truegold_level ?? 0}` : null;
              }).filter(Boolean).join(" · ") || "No Truegold tier reported"}</p></div>}
            </article>

            <article className="report-panel source-panel">
              <div className="panel-heading"><div><p className="eyebrow">PROVENANCE</p><h3>Data notes</h3></div><span className="panel-index">D / 04</span></div>
              <p className="source-status">{account.fresh === true ? "Fresh provider response" : account.fresh === false ? "Provider returned a cached profile" : "Provider response received"}</p>
              <p className="quiet">{sourceAge(account)}</p>
              {account.cachedAt && <p className="quiet">Provider cache time: {timestamp(account.cachedAt)}</p>}
              <p className="quiet">Dashboard fetched: {timestamp(account.fetchedAt)}</p>
            </article>
          </section>
        </>
      ) : !error ? (
        <div className="loading-panel" role="status">Loading governor profile…</div>
      ) : null}

      <footer className="footer"><span>INDEPENDENT FAN PROJECT · NOT AFFILIATED WITH KINGSHOT’S PUBLISHER</span><a href="https://api.mightpulse.com/" target="_blank" rel="noreferrer">DATA SOURCE: MIGHTPULSE ↗</a></footer>
    </main>
  );
}
