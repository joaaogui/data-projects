"use client";

import {
  computeDistanceToNubankHubKm,
  type PropertyCoordinate,
  resolveInstantPropertyCoordinate,
} from "@/lib/geocoding";
import type { CityHubCode, EvaluatedProperty, FloorRarity } from "@/types/housing";

export type MapStyleMode = "hybrid" | "satellite" | "roadmap";

export const MAP_STYLE_STORAGE_KEY = "housing_map_style_v1";

export const MAP_STYLE_CONFIG: Record<
  MapStyleMode,
  {
    label: string;
    shortLabel: string;
    url: string;
    fallbackUrl: string;
    attribution: string;
  }
> = {
  hybrid: {
    label: "Satélite + Ruas",
    shortLabel: "Satélite + Ruas",
    url: "https://{s}.google.com/vt/lyrs=y&hl=pt-BR&x={x}&y={y}&z={z}",
    fallbackUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Imagens &copy; Google Satellite Hybrid",
  },
  satellite: {
    label: "Satélite Puro",
    shortLabel: "Satélite",
    url: "https://{s}.google.com/vt/lyrs=s&hl=pt-BR&x={x}&y={y}&z={z}",
    fallbackUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Imagens &copy; Google Satellite",
  },
  roadmap: {
    label: "Mapa Limpo / Ruas",
    shortLabel: "Mapa Limpo",
    url: "https://{s}.google.com/vt/lyrs=m&hl=pt-BR&x={x}&y={y}&z={z}",
    fallbackUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "Dados do mapa &copy; Google Maps",
  },
};

export const HUB_BANNER_SUBTITLE: Record<CityHubCode, string> = {
  BH: "BH · Belvedere",
  RJ: "RJ · Porto Maravilha",
  SP: "SP · Pinheiros",
  CP: "CP · Viracopos",
  BSB: "BSB · Parque de Águas Claras",
};

export interface LeafletMapInstance {
  setView: (center: [number, number], zoom: number, opts?: unknown) => void;
  flyTo: (
    center: [number, number],
    zoom: number,
    opts?: { duration?: number },
  ) => void;
  fitBounds: (
    bounds: [[number, number], [number, number]],
    opts?: { padding?: [number, number]; maxZoom?: number; animate?: boolean },
  ) => void;
  getZoom: () => number;
  remove: () => void;
  invalidateSize: () => void;
}

export interface LeafletLayerGroup {
  clearLayers: () => void;
  addTo: (map: LeafletMapInstance) => LeafletLayerGroup;
}

export interface LeafletTileLayer {
  addTo: (map: LeafletMapInstance) => LeafletTileLayer;
  setUrl: (url: string) => void;
  on: (event: string, handler: () => void) => LeafletTileLayer;
}

export interface LeafletMarker {
  addTo: (group: LeafletLayerGroup) => LeafletMarker;
  on: (event: string, handler: () => void) => LeafletMarker;
  bindTooltip: (html: string, opts?: Record<string, unknown>) => LeafletMarker;
  openTooltip: () => LeafletMarker;
  setIcon?: (icon: unknown) => LeafletMarker;
  setZIndexOffset?: (offset: number) => LeafletMarker;
}

export interface LeafletPolyline {
  addTo: (group: LeafletLayerGroup) => LeafletPolyline;
}

export interface LeafletCircle {
  addTo: (group: LeafletLayerGroup) => LeafletCircle;
}

export interface LeafletNamespace {
  map: (
    el: HTMLElement,
    opts?: Record<string, unknown>,
  ) => LeafletMapInstance;
  tileLayer: (
    url: string,
    opts?: Record<string, unknown>,
  ) => LeafletTileLayer;
  layerGroup: () => LeafletLayerGroup;
  divIcon: (opts: {
    className?: string;
    html: string;
    iconSize?: [number, number];
    iconAnchor?: [number, number];
  }) => unknown;
  marker: (
    latlng: [number, number],
    opts?: Record<string, unknown>,
  ) => LeafletMarker;
  polyline: (
    latlngs: [number, number][],
    opts?: Record<string, unknown>,
  ) => LeafletPolyline;
  circle: (
    latlng: [number, number],
    opts?: Record<string, unknown>,
  ) => LeafletCircle;
}

declare global {
  interface Window {
    L?: LeafletNamespace;
  }
}

let leafletLoaderPromise: Promise<LeafletNamespace | null> | null = null;

export function loadLeafletFromCdn(): Promise<LeafletNamespace | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.L) return Promise.resolve(window.L);
  if (leafletLoaderPromise) return leafletLoaderPromise;

  leafletLoaderPromise = new Promise((resolve) => {
    if (!document.getElementById("leaflet-cdn-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-cdn-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      link.integrity =
        "sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H";
      link.crossOrigin = "anonymous";
      document.head.appendChild(link);
    }

    const existingScript = document.getElementById(
      "leaflet-cdn-js",
    ) as HTMLScriptElement | null;
    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(window.L ?? null));
      existingScript.addEventListener("error", () => resolve(null));
      return;
    }

    const script = document.createElement("script");
    script.id = "leaflet-cdn-js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.integrity =
      "sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH";
    script.crossOrigin = "anonymous";
    script.async = true;
    script.onload = () => resolve(window.L ?? null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });

  return leafletLoaderPromise;
}

export const FLOOR_RARITY_PILL: Record<FloorRarity, string> = {
  legendary:
    "border-amber-500/50 bg-amber-500/15 text-amber-800 dark:border-amber-400/50 dark:bg-amber-500/20 dark:text-amber-200",
  epic: "border-foreground/20 bg-foreground/8 text-foreground dark:border-foreground/25 dark:bg-foreground/12 dark:text-foreground",
  rare: "border-zinc-500/50 bg-zinc-500/15 text-zinc-800 dark:border-zinc-400/50 dark:bg-zinc-500/20 dark:text-zinc-200",
  uncommon:
    "border-zinc-400/50 bg-zinc-500/15 text-zinc-700 dark:border-zinc-500/50 dark:bg-zinc-500/20 dark:text-zinc-300",
  common:
    "border-rose-600/50 bg-rose-500/18 text-rose-800 dark:border-rose-400/50 dark:bg-rose-500/22 dark:text-rose-200",
};

const FLOOR_RARITY_BADGE_HEX: Record<FloorRarity, string> = {
  legendary: "#f59e0b", // Gold for Cobertura / Último andar
  epic: "#7c3aed", // Purple for Andar alto
  rare: "#0284c7", // Blue for Andar médio
  uncommon: "#475569", // Slate for Andar baixo
  common: "#e11d48", // Rose for Térreo
};

export function formatPinPriceCompact(value: number): string {
  const k = value / 1000;
  return `${k.toFixed(1).replace(".", ",")}k`;
}

export function getProviderName(provider: string): string {
  switch (provider) {
    case "quintoandar":
      return "QuintoAndar";
    case "vivareal":
      return "Viva Real";
    case "netimoveis":
      return "Netimóveis";
    case "imovelweb":
      return "Imovelweb";
    default:
      return "Zap Imóveis";
  }
}

export interface ResolvedDisplayPoint {
  key: string;
  prop: EvaluatedProperty;
  listIndex: number;
  rawLat: number;
  rawLng: number;
  coord: PropertyCoordinate;
  distHubKm: number;
}

/**
 * Resolves display coordinates for all visible properties while preserving each
 * property's true coordinate (`rawLat`, `rawLng`) for hub distance and connector lines.
 * Only applies a deterministic micro-fan (~18-25m, 0.00018°) when 2+ properties share
 * the exact same coordinate or building address so pins never drift across streets
 * or shift when sort order changes.
 */
export function resolveDisplayPoints(
  properties: EvaluatedProperty[],
  geocodedMap: Record<string, PropertyCoordinate> = {},
): ResolvedDisplayPoint[] {
  const rawItems: ResolvedDisplayPoint[] = properties.map((prop, idx) => {
    const key = `${prop.provider}:${prop.id}`;
    const baseCoord =
      geocodedMap[key] ??
      resolveInstantPropertyCoordinate({
        cityCode: prop.cityCode,
        neighborhood: prop.neighborhood,
        street: prop.street,
        streetNumber: prop.streetNumber,
        id: prop.id,
      });
    const rawLat = baseCoord.lat;
    const rawLng = baseCoord.lng;
    const distHubKm = computeDistanceToNubankHubKm(
      prop.cityCode,
      rawLat,
      rawLng,
    );
    return {
      key,
      prop,
      listIndex: idx + 1,
      rawLat,
      rawLng,
      coord: { ...baseCoord },
      distHubKm,
    };
  });

  // Group only co-located properties (Math.hypot(dLat, dLng) < 0.00015 or identical street+number within 0.00065)
  const visited = new Set<number>();
  for (let i = 0; i < rawItems.length; i++) {
    if (visited.has(i)) continue;
    const seed = rawItems[i]!;
    const group: ResolvedDisplayPoint[] = [seed];
    visited.add(i);

    const seedStreet = seed.prop.street.trim().toLowerCase();
    const seedNum = (seed.prop.streetNumber ?? "").trim().toLowerCase();
    const seedNb = seed.prop.neighborhood.trim().toLowerCase();

    for (let j = i + 1; j < rawItems.length; j++) {
      if (visited.has(j)) continue;
      const cand = rawItems[j]!;
      if (cand.prop.cityCode !== seed.prop.cityCode) continue;

      const dLat = cand.rawLat - seed.rawLat;
      const dLng = cand.rawLng - seed.rawLng;
      const dist = Math.hypot(dLat, dLng);

      const sameExactAddress =
        seedStreet.length > 0 &&
        seedStreet === cand.prop.street.trim().toLowerCase() &&
        seedNum === (cand.prop.streetNumber ?? "").trim().toLowerCase() &&
        seedNb === cand.prop.neighborhood.trim().toLowerCase() &&
        dist < 0.00065;

      if (dist < 0.00015 || sameExactAddress) {
        group.push(cand);
        visited.add(j);
      }
    }

    if (group.length <= 1) continue;

    // Sort by key so micro-fan positions are 100% deterministic regardless of current list sort order
    const sortedGroup = [...group].sort((a, b) => a.key.localeCompare(b.key));
    const anchorLat =
      sortedGroup.reduce((acc, it) => acc + it.rawLat, 0) / sortedGroup.length;
    const anchorLng =
      sortedGroup.reduce((acc, it) => acc + it.rawLng, 0) / sortedGroup.length;

    for (let idx = 0; idx < sortedGroup.length; idx++) {
      const item = sortedGroup[idx]!;
      const ring = Math.floor(idx / 8) + 1;
      const itemsInRing = Math.min(8, sortedGroup.length - (ring - 1) * 8);
      const posInRing = idx - (ring - 1) * 8;
      const angle = (2 * Math.PI * posInRing) / itemsInRing;
      const radius = 0.00018 * ring;
      item.coord.lat = Number(
        (anchorLat + Math.sin(angle) * radius).toFixed(6),
      );
      item.coord.lng = Number(
        (anchorLng + Math.cos(angle) * radius).toFixed(6),
      );
    }
  }

  return rawItems;
}

export function getPropertyPinZIndex(
  item: ResolvedDisplayPoint,
  isActive: boolean,
  isFav: boolean,
): number {
  const rankNum = item.prop.cityRank ?? item.prop.overallRank ?? item.listIndex;
  return isActive ? 5000 : isFav ? 2000 : 1000 - rankNum;
}

export function buildPropertyPinIcon(
  L: LeafletNamespace,
  item: ResolvedDisplayPoint,
  isActive: boolean,
  isFav: boolean,
): unknown {
  const { key, prop, listIndex } = item;
  const rankNum = prop.cityRank ?? prop.overallRank ?? listIndex;
  const priceCompact = formatPinPriceCompact(prop.totalMonthly);
  const rarity = prop.cardTags.floorTag?.rarity ?? null;
  const badgeColor = rarity ? FLOOR_RARITY_BADGE_HEX[rarity] : "#475569";

  const pillBg = isActive ? "#1e1b4b" : "#ffffff";
  const pillText = isActive ? "#ffffff" : "#0f172a";
  const pillBorder = isActive
    ? "2px solid #ffffff"
    : "1.5px solid rgba(15,23,42,0.22)";
  const pillShadow = isActive
    ? "0 8px 20px rgba(0,0,0,0.6), 0 0 0 3px rgba(139,92,246,0.55)"
    : "0 3px 10px rgba(0,0,0,0.45), 0 0 0 1.5px rgba(15,23,42,0.18)";
  const wrapperTransform = isActive
    ? "scale(1.18) translateY(-3px)"
    : "scale(1)";

  const iconWidth = 74;
  const iconHeight = 32;

  return L.divIcon({
    className: "housing-prop-pill-icon",
    iconSize: [iconWidth, iconHeight],
    iconAnchor: [iconWidth / 2, iconHeight],
    html: `
      <div
        data-prop-key="${key}"
        role="button"
        tabindex="0"
        style="
          position:relative;
          width:${iconWidth}px;
          height:${iconHeight}px;
          display:flex;
          flex-direction:column;
          align-items:center;
          justify-content:flex-end;
          transform:${wrapperTransform};
          transform-origin:bottom center;
          transition:transform 140ms cubic-bezier(0.2,0.8,0.2,1);
          cursor:pointer;
        "
      >
        <!-- Speech Bubble Pill -->
        <div style="
          position:relative;
          display:inline-flex;
          align-items:center;
          gap:4px;
          padding:3px 8px 3px 4px;
          border-radius:9999px;
          background:${pillBg};
          color:${pillText};
          border:${pillBorder};
          box-shadow:${pillShadow};
          white-space:nowrap;
          line-height:1;
        ">
          <!-- Floor-Tier Tinted Mini Rank Badge -->
          <span style="
            display:inline-flex;
            align-items:center;
            justify-content:center;
            padding:1.5px 4.5px;
            border-radius:9999px;
            background:${badgeColor};
            color:#ffffff;
            font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
            font-size:9px;
            font-weight:800;
            letter-spacing:-0.02em;
          ">#${rankNum}</span>

          <!-- Compact Price Text in Dark Bold Monospace (e.g. 4,1k) -->
          <span style="
            font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
            font-size:11px;
            font-weight:800;
            letter-spacing:-0.03em;
            color:${pillText};
          ">${priceCompact}</span>

          ${
            isFav
              ? `<span style="
                  position:absolute;
                  top:-5px;
                  right:-5px;
                  width:14px;
                  height:14px;
                  border-radius:9999px;
                  background:#e11d48;
                  color:#ffffff;
                  border:1.5px solid #ffffff;
                  display:inline-flex;
                  align-items:center;
                  justify-content:center;
                  font-size:8px;
                  box-shadow:0 2px 4px rgba(0,0,0,0.35);
                ">♥</span>`
              : ""
          }
        </div>

        <!-- Crisp Downward Pointer Tail (▼) -->
        <div style="
          width:0;
          height:0;
          border-left:6px solid transparent;
          border-right:6px solid transparent;
          border-top:7px solid ${pillBg};
          margin-top:-1px;
          filter:drop-shadow(0 2px 1.5px rgba(15,23,42,0.45));
        "></div>
      </div>
    `,
  });
}
