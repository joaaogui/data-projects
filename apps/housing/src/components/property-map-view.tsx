"use client";

import {
  FLOOR_RARITY_PILL,
  HUB_BANNER_SUBTITLE,
  MAP_STYLE_CONFIG,
  MAP_STYLE_STORAGE_KEY,
  buildPropertyPinIcon,
  getPropertyPinZIndex,
  getProviderName,
  loadLeafletFromCdn,
  resolveDisplayPoints,
  type LeafletLayerGroup,
  type LeafletMapInstance,
  type LeafletMarker,
  type LeafletTileLayer,
  type MapStyleMode,
  type ResolvedDisplayPoint,
} from "@/components/map/map-helpers";
import {
  getCardPhotoUrl,
  handleImgError,
} from "@/components/property-photo-showcase";
import { bhPlaces, brands, closestPlaces } from "@/lib/bh-places";
import {
  ALL_NUBANK_HUB_LOCATIONS,
  NUBANK_HUBS,
  type PropertyCoordinate,
} from "@/lib/geocoding";
import type { CityHubCode, EvaluatedProperty } from "@/types/housing";
import {
  Building2,
  Compass,
  ExternalLink,
  Globe,
  Heart,
  Images,
  ListFilter,
  Map as MapIcon,
  Navigation,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export {
  formatPinPriceCompact,
  resolveDisplayPoints,
  type MapStyleMode,
  type ResolvedDisplayPoint,
} from "@/components/map/map-helpers";

export interface PropertyMapViewProps {
  properties: EvaluatedProperty[];
  totalFilteredCount?: number;
  onLoadMore?: () => void;
  selectedCity: CityHubCode | "ALL";
  favoriteKeys: string[];
  hoveredPropertyKey: string | null;
  selectedPropertyKey: string | null;
  onHoverProperty: (key: string | null) => void;
  onSelectProperty: (key: string | null) => void;
  onFocusCardInList: (key: string) => void;
  onToggleFavorite: (key: string) => void;
  onOpenGallery: (property: EvaluatedProperty, initialIndex: number) => void;
}

export function PropertyMapView({
  properties,
  totalFilteredCount,
  onLoadMore,
  selectedCity,
  favoriteKeys,
  hoveredPropertyKey,
  selectedPropertyKey,
  onHoverProperty,
  onSelectProperty,
  onFocusCardInList,
  onToggleFavorite,
  onOpenGallery,
}: PropertyMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<LeafletMapInstance | null>(null);
  const tileLayerRef = useRef<LeafletTileLayer | null>(null);
  const markersGroupRef = useRef<LeafletLayerGroup | null>(null);
  const hubsGroupRef = useRef<LeafletLayerGroup | null>(null);
  const lineGroupRef = useRef<LeafletLayerGroup | null>(null);

  const [layers, setLayers] = useState<Record<string, boolean>>(() => {
    const base = { "Sam’s Club": true, "McDonald’s": true };
    try {
      const raw = typeof window === "undefined" ? null : window.sessionStorage.getItem("housing-map-layers");
      return raw ? { ...base, ...JSON.parse(raw) } : base;
    } catch {
      return base;
    }
  });
  useEffect(() => {
    try {
      window.sessionStorage.setItem("housing-map-layers", JSON.stringify(layers));
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }, [layers]);
  const showBhPlaces = selectedCity === "BH" ||
    (selectedCity === "ALL" && properties.some(p => p.cityCode === "BH"));
  const [leafletReady, setLeafletReady] = useState<boolean>(false);
  const [mapStyle, setMapStyle] = useState<MapStyleMode>("hybrid");
  const mapStyleRef = useRef<MapStyleMode>("hybrid");
  const [focusedHubCity, setFocusedHubCity] = useState<CityHubCode | "ALL">(
    selectedCity,
  );
  const [geocodedMap, setGeocodedMap] = useState<
    Record<string, PropertyCoordinate>
  >({});
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);
  const [geocodeRetryTick, setGeocodeRetryTick] = useState<number>(0);
  const finalGeocodedKeysRef = useRef<Set<string>>(new Set());
  const geocodeRetryCountRef = useRef<{ sig: string; count: number }>({
    sig: "",
    count: 0,
  });
  const lastAutoFramedSelectedKeyRef = useRef<string | null>(null);
  const lastFitSignatureRef = useRef<string>("");
  const propertyMarkersMapRef = useRef<
    Map<string, { marker: LeafletMarker; point: ResolvedDisplayPoint }>
  >(new Map());
  const prevActiveKeyRef = useRef<string | null>(null);
  const activeKey = hoveredPropertyKey ?? selectedPropertyKey;
  const activeKeyRef = useRef<string | null>(activeKey);
  activeKeyRef.current = activeKey;
  const onHoverPropertyRef = useRef(onHoverProperty);
  onHoverPropertyRef.current = onHoverProperty;
  const onSelectPropertyRef = useRef(onSelectProperty);
  onSelectPropertyRef.current = onSelectProperty;

  const favoriteSet = useMemo(() => new Set(favoriteKeys), [favoriteKeys]);

  useEffect(() => {
    setFocusedHubCity(selectedCity);
  }, [selectedCity]);

  // Load persisted map style preference from localStorage (defaults to "hybrid" = Satélite + Ruas)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem(MAP_STYLE_STORAGE_KEY);
      if (saved === "hybrid" || saved === "satellite" || saved === "roadmap") {
        setMapStyle(saved);
        mapStyleRef.current = saved;
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleSelectMapStyle = useCallback((nextStyle: MapStyleMode) => {
    setMapStyle(nextStyle);
    mapStyleRef.current = nextStyle;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(MAP_STYLE_STORAGE_KEY, nextStyle);
      } catch {
        // Ignore storage write errors
      }
    }
  }, []);

  // Compute coordinates for all visible properties with true coordinates + deterministic micro-fan
  const resolvedItems = useMemo(
    () => resolveDisplayPoints(properties, geocodedMap),
    [properties, geocodedMap],
  );

  // Background geocode refinement for visible properties with 800ms retry queue for un-finalized items
  useEffect(() => {
    const missing = properties
      .filter((p) => {
        const k = `${p.provider}:${p.id}`;
        return !finalGeocodedKeysRef.current.has(k);
      })
      .slice(0, 32)
      .map((p) => ({
        key: `${p.provider}:${p.id}`,
        cityCode: p.cityCode,
        city: p.city,
        neighborhood: p.neighborhood,
        street: p.street,
        streetNumber: p.streetNumber,
      }));

    if (missing.length === 0) return;

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    setIsGeocoding(true);

    void fetch("/api/geocode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: missing }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            coordinates?: Record<string, PropertyCoordinate>;
            nextRetryDelayMs?: number | null;
          } | null,
        ) => {
          if (cancelled || !data?.coordinates) return;
          for (const [k, pt] of Object.entries(data.coordinates)) {
            if (pt.final === true) {
              finalGeocodedKeysRef.current.add(k);
            }
          }
          setGeocodedMap((prev) => ({
            ...prev,
            ...data.coordinates,
          }));
          const remainingCount = properties.filter(
            (p) => !finalGeocodedKeysRef.current.has(`${p.provider}:${p.id}`),
          ).length;
          if (remainingCount > 0) {
            const batchSig = missing.map((m) => m.key).join(",");
            if (geocodeRetryCountRef.current.sig !== batchSig) {
              geocodeRetryCountRef.current = { sig: batchSig, count: 0 };
            }
            const attempt = geocodeRetryCountRef.current.count + 1;
            geocodeRetryCountRef.current.count = attempt;
            const maxAttempts = 6;
            if (attempt <= maxAttempts) {
              const baseDelay =
                remainingCount > missing.length
                  ? 800
                  : typeof data.nextRetryDelayMs === "number" &&
                      data.nextRetryDelayMs > 0
                    ? data.nextRetryDelayMs
                    : 800;
              const delayMs = Math.min(
                15_000,
                baseDelay * Math.pow(2, Math.max(0, attempt - 1)),
              );
              retryTimer = setTimeout(() => {
                if (!cancelled) {
                  setGeocodeRetryTick((t) => t + 1);
                }
              }, delayMs);
            }
          }
        },
      )
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsGeocoding(false);
      });

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [properties, geocodeRetryTick]);

  // Initialize Leaflet Map
  useEffect(() => {
    let mounted = true;
    void loadLeafletFromCdn().then((L) => {
      if (!mounted || !L || !mapContainerRef.current) return;
      if (mapInstanceRef.current) {
        setLeafletReady(true);
        return;
      }

      const defaultCenter: [number, number] =
        selectedCity !== "ALL"
          ? [NUBANK_HUBS[selectedCity].lat, NUBANK_HUBS[selectedCity].lng]
          : [-19.9325, -43.9355];

      const map = L.map(mapContainerRef.current, {
        center: defaultCenter,
        zoom: 13.5,
        maxZoom: 20,
        zoomControl: true,
        scrollWheelZoom: true,
      });

      const initialStyle = mapStyleRef.current;
      const tileLayer = L.tileLayer(MAP_STYLE_CONFIG[initialStyle].url, {
        subdomains: ["mt0", "mt1", "mt2", "mt3"],
        attribution: MAP_STYLE_CONFIG[initialStyle].attribution,
        maxZoom: 20,
        maxNativeZoom: 20,
      }).addTo(map);

      let consecutiveTileErrors = 0;
      tileLayer.on("tileload", () => {
        consecutiveTileErrors = 0;
      });
      tileLayer.on("tileerror", () => {
        consecutiveTileErrors += 1;
        if (consecutiveTileErrors >= 6) {
          consecutiveTileErrors = 0;
          tileLayer.setUrl(MAP_STYLE_CONFIG[mapStyleRef.current].fallbackUrl);
        }
      });

      const lineGroup = L.layerGroup().addTo(map);
      const hubsGroup = L.layerGroup().addTo(map);
      const markersGroup = L.layerGroup().addTo(map);

      mapInstanceRef.current = map;
      tileLayerRef.current = tileLayer;
      lineGroupRef.current = lineGroup;
      hubsGroupRef.current = hubsGroup;
      markersGroupRef.current = markersGroup;

      setLeafletReady(true);
    });

    return () => {
      mounted = false;
    };
  }, [selectedCity]);

  // Cleanup map on unmount
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update tile layer URL when map style changes
  useEffect(() => {
    if (tileLayerRef.current) {
      tileLayerRef.current.setUrl(MAP_STYLE_CONFIG[mapStyle].url);
    }
  }, [mapStyle]);

  // Fit bounds or fly directly to a Nubank city hub
  const fitMapToCurrentItems = useCallback(
    (targetCity?: CityHubCode | "ALL", flyToHubDirectly?: boolean) => {
      const map = mapInstanceRef.current;
      if (!map) return;

      if (targetCity && targetCity !== "ALL" && flyToHubDirectly) {
        setFocusedHubCity(targetCity);
        const hub = NUBANK_HUBS[targetCity];
        const cityHubs = ALL_NUBANK_HUB_LOCATIONS.filter(
          (h) => h.cityCode === targetCity,
        );
        const cityItems = resolvedItems.filter(
          (item) => item.prop.cityCode === targetCity,
        );
        if (cityItems.length > 0) {
          const lats = [
            ...cityItems.map((i) => i.coord.lat),
            ...cityHubs.map((h) => h.lat),
          ];
          const lngs = [
            ...cityItems.map((i) => i.coord.lng),
            ...cityHubs.map((h) => h.lng),
          ];
          map.fitBounds(
            [
              [Math.min(...lats), Math.min(...lngs)],
              [Math.max(...lats), Math.max(...lngs)],
            ],
            { padding: [48, 48], maxZoom: 14.5, animate: false },
          );
        } else {
          map.setView([hub.lat, hub.lng], 15.5);
        }
        return;
      }

      if (targetCity === "ALL") {
        setFocusedHubCity("ALL");
        if (resolvedItems.length === 0) {
          const hub = NUBANK_HUBS[selectedCity !== "ALL" ? selectedCity : "BH"];
          map.setView([hub.lat, hub.lng], 14);
          return;
        }
        const presentCities = Array.from(
          new Set(resolvedItems.map((i) => i.prop.cityCode)),
        );
        const lats = [
          ...resolvedItems.map((i) => i.coord.lat),
          ...presentCities.map((c) => NUBANK_HUBS[c].lat),
        ];
        const lngs = [
          ...resolvedItems.map((i) => i.coord.lng),
          ...presentCities.map((c) => NUBANK_HUBS[c].lng),
        ];
        map.fitBounds(
          [
            [Math.min(...lats), Math.min(...lngs)],
            [Math.max(...lats), Math.max(...lngs)],
          ],
          { padding: [48, 48], maxZoom: 14.5, animate: false },
        );
        return;
      }

      const itemsInScope = targetCity
        ? resolvedItems.filter((item) => item.prop.cityCode === targetCity)
        : selectedCity !== "ALL"
          ? resolvedItems.filter(
              (item) => item.prop.cityCode === selectedCity,
            )
          : resolvedItems;

      if (itemsInScope.length === 0) {
        const hubCity =
          targetCity ?? (selectedCity !== "ALL" ? selectedCity : "BH");
        const hub = NUBANK_HUBS[hubCity];
        map.setView([hub.lat, hub.lng], 14);
        return;
      }

      // On initial auto-fit when multiple cities are mixed, focus on the dominant city so initial zoom is street-level
      let finalItems = itemsInScope;
      let dominantCity: CityHubCode = itemsInScope[0]!.prop.cityCode;
      if (!targetCity && selectedCity === "ALL") {
        const counts = new Map<CityHubCode, number>();
        for (const it of itemsInScope) {
          counts.set(it.prop.cityCode, (counts.get(it.prop.cityCode) ?? 0) + 1);
        }
        let bestCount = 0;
        for (const [c, cnt] of counts.entries()) {
          if (cnt > bestCount) {
            bestCount = cnt;
            dominantCity = c;
          }
        }
        finalItems = itemsInScope.filter(
          (it) => it.prop.cityCode === dominantCity,
        );
      }

      const hub = NUBANK_HUBS[dominantCity];
      const lats = [...finalItems.map((i) => i.coord.lat), hub.lat];
      const lngs = [...finalItems.map((i) => i.coord.lng), hub.lng];

      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);

      map.fitBounds(
        [
          [minLat, minLng],
          [maxLat, maxLng],
        ],
        { padding: [48, 48], maxZoom: 14.5, animate: false },
      );
    },
    [resolvedItems, selectedCity],
  );

  // Auto-fit when city or visible property set changes significantly
  useEffect(() => {
    if (!leafletReady || resolvedItems.length === 0) return;
    const sig = `${selectedCity}:${resolvedItems
      .slice(0, 5)
      .map((i) => i.key)
      .join(",")}:${resolvedItems.length}`;
    if (lastFitSignatureRef.current !== sig) {
      lastFitSignatureRef.current = sig;
      fitMapToCurrentItems();
    }
  }, [leafletReady, selectedCity, resolvedItems, fitMapToCurrentItems]);

  // Frame selected property together with its Nubank Office Hub once per selection
  useEffect(() => {
    if (!selectedPropertyKey) {
      lastAutoFramedSelectedKeyRef.current = null;
      return;
    }
    if (!leafletReady || !mapInstanceRef.current) return;
    if (lastAutoFramedSelectedKeyRef.current === selectedPropertyKey) return;
    const found = resolvedItems.find((i) => i.key === selectedPropertyKey);
    if (!found) return;
    lastAutoFramedSelectedKeyRef.current = selectedPropertyKey;
    const hub = NUBANK_HUBS[found.prop.cityCode];
    const minLat = Math.min(found.rawLat, hub.lat) - 0.004;
    const maxLat = Math.max(found.rawLat, hub.lat) + 0.004;
    const minLng = Math.min(found.rawLng, hub.lng) - 0.006;
    const maxLng = Math.max(found.rawLng, hub.lng) + 0.006;
    mapInstanceRef.current.fitBounds(
      [
        [minLat, minLng],
        [maxLat, maxLng],
      ],
      { padding: [56, 56], maxZoom: 15, animate: true },
    );
  }, [leafletReady, selectedPropertyKey, resolvedItems]);

  // Effect 1: Create Nubank Hub HQ Beacons + Commute Radius Rings and Property Speech-Bubble Pins once per dataset/favorites change (NOT on hover/select)
  useEffect(() => {
    const L = typeof window !== "undefined" ? window.L : undefined;
    if (
      !leafletReady ||
      !L ||
      !markersGroupRef.current ||
      !hubsGroupRef.current
    ) {
      return;
    }

    const markersGroup = markersGroupRef.current;
    const hubsGroup = hubsGroupRef.current;

    markersGroup.clearLayers();
    hubsGroup.clearLayers();
    propertyMarkersMapRef.current.clear();

    // 1. Render Nubank Office HQ Beacons + 2.5km Commute Radius Rings
    // Only show hubs for cities that actually have listings on the map (or the selected city).
    const presentCities = new Set(resolvedItems.map((it) => it.prop.cityCode));
    const activeHubs = [...ALL_NUBANK_HUB_LOCATIONS, NUBANK_HUBS.BSB].filter((h) =>
      selectedCity === "ALL"
        ? presentCities.size === 0
          ? h.cityCode === "BH"
          : presentCities.has(h.cityCode)
        : h.cityCode === selectedCity,
    );

    for (const hub of activeHubs) {
      if (typeof L.circle === "function") {
        // Outer 2.5 km commute ring
        L.circle([hub.lat, hub.lng], {
          radius: 2500,
          color: "#a855f7",
          weight: 1.5,
          dashArray: "6 6",
          fillColor: "#a855f7",
          fillOpacity: 0.05,
          interactive: false,
        }).addTo(hubsGroup);
      }

      const subtitle =
        hub.bannerSubtitle || HUB_BANNER_SUBTITLE[hub.cityCode];
      const hubIcon = L.divIcon({
        className: "housing-nu-hub-icon",
        iconSize: [44, 44],
        iconAnchor: [22, 22],
        html: `
          <div style="
            position:relative;
            width:44px;
            height:44px;
            display:flex;
            align-items:center;
            justify-content:center;
            cursor:pointer;
          ">
            <!-- Outer Animated Radar Pulse Halo -->
            <div style="
              position:absolute;
              inset:-10px;
              border-radius:9999px;
              background:rgba(168,85,247,0.38);
              border:2px solid rgba(253,224,71,0.75);
              animation:housing-nu-pulse 2.2s infinite ease-out;
              pointer-events:none;
            "></div>

            <!-- Secondary 3D Radar Ring -->
            <div style="
              position:absolute;
              inset:-2px;
              border-radius:9999px;
              background:rgba(88,28,135,0.45);
              border:2.5px solid #fde047;
              box-shadow:0 0 22px rgba(168,85,247,0.95), 0 0 8px rgba(253,224,71,0.9);
              pointer-events:none;
            "></div>

            <!-- Inner 36x36 Circular HQ Crest -->
            <div style="
              position:relative;
              z-index:2;
              width:36px;
              height:36px;
              border-radius:9999px;
              background:linear-gradient(135deg,#9333ea 0%,#581c87 100%);
              border:2.5px solid #ffffff;
              box-shadow:0 4px 16px rgba(88,28,135,0.75);
              display:flex;
              align-items:center;
              justify-content:center;
              color:#ffffff;
            ">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/>
                <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/>
                <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/>
                <path d="M10 6h4"/>
                <path d="M10 10h4"/>
                <path d="M10 14h4"/>
                <path d="M10 18h4"/>
              </svg>
            </div>

            <!-- Distinctive Floating HQ Banner Label Above Crest -->
            <div style="
              position:absolute;
              bottom:calc(100% + 7px);
              left:50%;
              transform:translateX(-50%);
              z-index:3;
              display:flex;
              flex-direction:column;
              align-items:center;
              pointer-events:none;
            ">
              <div style="
                display:flex;
                flex-direction:column;
                align-items:center;
                padding:3.5px 10px;
                border-radius:8px;
                background:linear-gradient(135deg,#3b0764 0%,#1e1b4b 100%);
                border:2px solid #fde047;
                box-shadow:0 8px 20px rgba(0,0,0,0.75), 0 0 0 1.5px rgba(255,255,255,0.9);
                white-space:nowrap;
                line-height:1.15;
              ">
                <span style="
                  font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
                  font-size:9.5px;
                  font-weight:900;
                  letter-spacing:0.06em;
                  color:#fde047;
                ">${hub.cityCode === "BSB" ? "★ REFERÊNCIA ATUAL (BSB)" : "★ ESCRITÓRIO NUBANK"}</span>
                <span style="
                  font-family:ui-sans-serif,system-ui,sans-serif;
                  font-size:10px;
                  font-weight:800;
                  color:#ffffff;
                ">${subtitle}</span>
              </div>
              <div style="
                width:0;
                height:0;
                border-left:5.5px solid transparent;
                border-right:5.5px solid transparent;
                border-top:6.5px solid #fde047;
                margin-top:-1px;
              "></div>
            </div>
          </div>
        `,
      });

      const marker = L.marker([hub.lat, hub.lng], {
        icon: hubIcon,
        zIndexOffset: 4200,
      }).addTo(hubsGroup);

      marker.bindTooltip(
        `<div style="font-size:11px;font-weight:800;color:#fde047;">★ ${hub.name}</div><div style="font-size:10.5px;color:#f8fafc;margin-top:1px;">${hub.address}</div><div style="font-size:9.5px;color:#c084fc;margin-top:2px;">Raio tracejado = 2,5 km do escritório</div>`,
        {
          direction: "bottom",
          offset: [0, 22],
          className: "housing-hub-tooltip",
        },
      );

      marker.on("click", () => {
        setFocusedHubCity(hub.cityCode);
        mapInstanceRef.current?.flyTo([hub.lat, hub.lng], 16.5, {
          duration: 0.65,
        });
      });
    }

    // Show BH shopping references whenever BH is in the current map scope.
    if (showBhPlaces) {
      for (const place of bhPlaces) {
        if (!layers[place.brand]) continue;
        const icon = L.divIcon({
          className: "housing-nearby-place-icon",
          html: `<div style="width:28px;height:28px;border:2px solid white;border-radius:9999px;background:${place.color};color:white;display:grid;place-items:center;font:900 12px ui-sans-serif,system-ui;box-shadow:0 2px 8px #0008">${place.symbol}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        L.marker([place.lat, place.lng], { icon, title: place.name, zIndexOffset: 3500 })
          .addTo(hubsGroup)
          .bindTooltip(
            `<div style="font-size:11px;font-weight:800">${place.name}</div><div style="font-size:10px;margin-top:2px">${place.address}</div>`,
            { direction: "top", offset: [0, -14] },
          );
      }
    }

    // 2. Render Crisp Airbnb-Style White Speech-Bubble Pointer Pins for Properties
    const currentActiveKey = activeKeyRef.current;
    for (const item of resolvedItems) {
      const { key, coord } = item;
      const isActive = currentActiveKey === key;
      const isFav = favoriteSet.has(key);
      const icon = buildPropertyPinIcon(L, item, isActive, isFav);
      const marker = L.marker([coord.lat, coord.lng], {
        icon,
        zIndexOffset: getPropertyPinZIndex(item, isActive, isFav),
      }).addTo(markersGroup);

      marker.on("mouseover", () => {
        onHoverPropertyRef.current(key);
      });
      marker.on("mouseout", () => {
        onHoverPropertyRef.current(null);
      });
      marker.on("click", () => {
        onSelectPropertyRef.current(key);
      });

      propertyMarkersMapRef.current.set(key, { marker, point: item });
    }
    prevActiveKeyRef.current = currentActiveKey;
  }, [leafletReady, resolvedItems, favoriteSet, showBhPlaces, layers, selectedCity]);

  // Effect 2: O(1) hover/selection highlighting & connector line update without rebuilding all markers
  useEffect(() => {
    const L = typeof window !== "undefined" ? window.L : undefined;
    if (!leafletReady || !L || !lineGroupRef.current) return;

    const lineGroup = lineGroupRef.current;
    lineGroup.clearLayers();

    const prevKey = prevActiveKeyRef.current;
    if (prevKey && prevKey !== activeKey) {
      const prevEntry = propertyMarkersMapRef.current.get(prevKey);
      if (prevEntry) {
        const isFav = favoriteSet.has(prevKey);
        prevEntry.marker.setIcon?.(
          buildPropertyPinIcon(L, prevEntry.point, false, isFav),
        );
        prevEntry.marker.setZIndexOffset?.(
          getPropertyPinZIndex(prevEntry.point, false, isFav),
        );
      }
    }

    if (activeKey) {
      const nextEntry = propertyMarkersMapRef.current.get(activeKey);
      if (nextEntry) {
        const isFav = favoriteSet.has(activeKey);
        nextEntry.marker.setIcon?.(
          buildPropertyPinIcon(L, nextEntry.point, true, isFav),
        );
        nextEntry.marker.setZIndexOffset?.(
          getPropertyPinZIndex(nextEntry.point, true, isFav),
        );
      }

      const activeItem =
        nextEntry?.point ?? resolvedItems.find((i) => i.key === activeKey);
      if (activeItem) {
        const hub = NUBANK_HUBS[activeItem.prop.cityCode];
        L.polyline(
          [
            [activeItem.rawLat, activeItem.rawLng],
            [hub.lat, hub.lng],
          ],
          {
            color: "#a855f7",
            weight: 3,
            opacity: 0.92,
            dashArray: "6, 6",
          },
        ).addTo(lineGroup);
      }
    }

    prevActiveKeyRef.current = activeKey;
  }, [leafletReady, activeKey, resolvedItems, favoriteSet]);

  const activePreviewItem = useMemo(() => {
    const key = selectedPropertyKey ?? hoveredPropertyKey;
    if (!key) return null;
    return resolvedItems.find((i) => i.key === key) ?? null;
  }, [selectedPropertyKey, hoveredPropertyKey, resolvedItems]);

  const cityCounts = useMemo(() => {
    const map: Record<CityHubCode, number> = { BH: 0, RJ: 0, CP: 0, SP: 0, BSB: 0 };
    for (const item of resolvedItems) {
      map[item.prop.cityCode] += 1;
    }
    return map;
  }, [resolvedItems]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-xl border bg-card shadow-xs">
      <div className="relative flex flex-wrap items-center justify-between gap-1.5 border-b bg-card/95 px-2 py-1 text-xs backdrop-blur-xs z-[1050]">
        {/* Quick City-Hub Jump Buttons */}
        <div className="flex flex-wrap items-center gap-1 min-w-0">
          {(["BH", "RJ", "CP", "SP", "BSB"] as const)
            .filter((c) =>
              selectedCity === "ALL"
                ? cityCounts[c] > 0
                : c === selectedCity,
            )
            .map((c) => {
            const count = cityCounts[c];
            const isHubActive = focusedHubCity === c;
            return (
              <button
                key={`map-jump-${c}`}
                type="button"
                data-testid={`map-jump-${c}`}
                onClick={() => fitMapToCurrentItems(c, true)}
                title={`Voar para ${NUBANK_HUBS[c].name} (${NUBANK_HUBS[c].address})`}
                className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-1 sm:py-0.5 font-mono text-[10px] font-bold transition-all whitespace-nowrap ${
                  isHubActive
                    ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                    : count > 0
                      ? "border-border bg-background text-foreground hover:border-foreground/40 hover:bg-secondary"
                      : "border-border/60 bg-background/50 text-muted-foreground hover:bg-secondary"
                }`}
              >
                <span aria-hidden="true" className="text-[9px]">
                  📍
                </span>
                <span>Nu {c}</span>
              </button>
            );
          })}

          {showBhPlaces && (
            <details className="relative">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md border bg-background px-2 py-1 sm:py-0.5 text-[10px] font-semibold text-foreground hover:bg-secondary whitespace-nowrap">
                Camadas
              </summary>
              <div className="absolute left-0 top-full z-[1200] mt-1 flex max-h-56 w-40 flex-col gap-1 overflow-y-auto rounded-lg border bg-card p-1.5 text-xs shadow-xl">
                {brands.map((brand) => {
                  const active = layers[brand];
                  return (
                    <button
                      key={brand}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setLayers((old) => ({ ...old, [brand]: !old[brand] }))
                      }
                      className={`flex items-center justify-between rounded-md border px-2 py-1 text-left text-[11px] font-medium transition-colors ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-background text-foreground hover:bg-secondary"
                      }`}
                    >
                      <span>{brand}</span>
                      {active && <span aria-hidden="true">✓</span>}
                    </button>
                  );
                })}
                <a
                  className="pt-0.5 text-[10px] text-muted-foreground underline"
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                >
                  © OpenStreetMap
                </a>
              </div>
            </details>
          )}
          <button
            type="button"
            data-testid="map-jump-all"
            onClick={() => fitMapToCurrentItems("ALL")}
            title="Enquadrar todos os imóveis visíveis"
            className={`${selectedCity === "ALL" ? "inline-flex" : "hidden"} items-center gap-1 rounded-md border px-1.5 py-1 sm:py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
              focusedHubCity === "ALL"
                ? "border-primary/50 bg-primary/10 text-primary"
                : "bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            <Compass className="h-2.5 w-2.5 text-primary" />
            <span className="hidden sm:inline">Ver </span>
            <span>Todos</span>
          </button>

          {isGeocoding && (
            <span
              title="Buscando coordenadas GPS em segundo plano"
              className="inline-flex shrink-0 items-center whitespace-nowrap rounded border border-amber-500/30 bg-amber-500/10 px-1 py-0.5 font-mono text-[9px] text-amber-700 dark:text-amber-300"
            >
              GPS…
            </span>
          )}

          {onLoadMore &&
            totalFilteredCount !== undefined &&
            properties.length < totalFilteredCount && (
              <button
                type="button"
                data-testid="map-load-more-button"
                onClick={onLoadMore}
                className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary hover:bg-primary/20 whitespace-nowrap"
              >
                +Mais ({properties.length} de {totalFilteredCount})
              </button>
            )}
        </div>

        {/* Layer Switcher: Satélite + Ruas | Satélite | Mapa Limpo */}
        <div
          role="group"
          aria-label="Modo de visualização do mapa"
          className="inline-flex max-w-full items-center overflow-x-auto rounded-md border bg-muted/60 p-0.5 shrink-0"
        >
          {(
            [
              {
                id: "hybrid",
                label: "Satélite + Ruas",
                mobileLabel: "Híbrido",
                icon: Globe,
              },
              {
                id: "satellite",
                label: "Satélite",
                mobileLabel: "Satélite",
                icon: Globe,
              },
              {
                id: "roadmap",
                label: "Mapa Limpo",
                mobileLabel: "Ruas",
                icon: MapIcon,
              },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const isActive = mapStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`map-style-${opt.id}`}
                aria-pressed={isActive}
                onClick={() => handleSelectMapStyle(opt.id)}
                title={MAP_STYLE_CONFIG[opt.id].label}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-1 sm:py-0.5 text-[9.5px] font-semibold transition-all whitespace-nowrap ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-2.5 w-2.5" />
                <span className="sm:hidden">{opt.mobileLabel}</span>
                <span className="hidden sm:inline">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Map Canvas */}
      <div
        role="presentation"
        className="relative flex-1 min-h-[300px] sm:min-h-[380px] w-full bg-slate-950/30"
        onClick={(e) => {
          const target = e.target as HTMLElement | null;
          if (target?.closest?.('[data-testid="map-selected-property-card"]')) {
            return;
          }
          const propPin = target?.closest?.("[data-prop-key]") as HTMLElement | null;
          const propKey = propPin?.getAttribute("data-prop-key");
          if (propKey) {
            onSelectProperty(propKey);
          }
        }}
      >
        <div ref={mapContainerRef} className="h-full w-full z-10" />
        {!leafletReady && (
          <div className="pointer-events-none absolute inset-0 z-15 flex flex-col items-center justify-center gap-2 bg-muted/60 text-xs font-medium text-muted-foreground backdrop-blur-xs">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <span>Carregando mapa…</span>
          </div>
        )}

        {/* Ultra-Compact Floating Key Pill (Top-Right) */}
        <div className="pointer-events-none absolute right-2 top-2 z-20 hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/80 px-2.5 py-0.5 text-[9.5px] font-medium text-white shadow-lg backdrop-blur-md">
          <span className="inline-flex items-center gap-1 font-bold text-amber-300">
            <span className="inline-block h-2 w-2 rounded-full bg-white ring-1 ring-white/60" />
            ★ Escritório Nu (2,5 km)
          </span>
          <span className="opacity-30">|</span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#f59e0b]" />
            Cob
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#7c3aed]" />
            Alto
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#0284c7]" />
            Méd
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#475569]" />
            Baixo
          </span>
        </div>

        {/* Sleek, Compact Selected / Hovered Property Floating Card */}
        {activePreviewItem && (
          <div
            data-testid="map-selected-property-card"
            className="absolute inset-x-2 bottom-2 z-30 mx-auto max-w-lg rounded-xl border border-primary/45 bg-card/95 p-2 shadow-2xl backdrop-blur-md transition-all sm:inset-x-3 sm:bottom-2.5"
          >
            <div className="flex items-center gap-2.5">
              {/* Compact Thumbnail with Gallery Trigger */}
              {activePreviewItem.prop.samplePhotos[0]?.url ? (
                <button
                  type="button"
                  onClick={() => onOpenGallery(activePreviewItem.prop, 0)}
                  className="group relative h-14 w-18 shrink-0 cursor-zoom-in overflow-hidden rounded-lg border bg-muted sm:h-16 sm:w-22"
                >
                  <img
                    src={getCardPhotoUrl(
                      activePreviewItem.prop.samplePhotos[0].url,
                    )}
                    referrerPolicy="no-referrer"
                    onError={(e) =>
                      handleImgError(
                        e,
                        activePreviewItem.prop.samplePhotos[0]!.url,
                      )
                    }
                    alt={activePreviewItem.prop.neighborhood}
                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                  />
                  <span className="absolute bottom-0.5 right-0.5 inline-flex items-center gap-0.5 rounded bg-slate-950/80 px-1 py-0.5 font-mono text-[8px] font-semibold text-white">
                    <Images className="h-2 w-2" />
                    {activePreviewItem.prop.samplePhotos.length}
                  </span>
                </button>
              ) : (
                <div className="flex h-14 w-18 shrink-0 items-center justify-center rounded-lg border bg-muted text-[10px] text-muted-foreground sm:h-16 sm:w-22">
                  <Building2 className="h-4 w-4 opacity-40" />
                </div>
              )}

              {/* Compact Details */}
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-1">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white dark:bg-primary">
                      #
                      {activePreviewItem.prop.overallRank ??
                        activePreviewItem.listIndex}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                      <Navigation className="h-2.5 w-2.5 text-foreground" />
                      <span>
                        a{" "}
                        {activePreviewItem.distHubKm
                          .toFixed(1)
                          .replace(".", ",")}{" "}
                        km do{" "}
                        <span className="sm:hidden">Nu</span>
                        <span className="hidden sm:inline">
                          Escritório Nubank
                        </span>
                      </span>
                    </span>
                    <span
                      data-testid="map-preview-coord-precision"
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9.5px] font-semibold ${
                        activePreviewItem.coord.source === "neighborhood" ||
                        activePreviewItem.coord.source === "street"
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                      }`}
                    >
                      {activePreviewItem.coord.source === "neighborhood" ||
                      activePreviewItem.coord.source === "street"
                        ? "📍 Posição aprox. no bairro/rua"
                        : "📍 Rua exata"}
                    </span>
                    {activePreviewItem.prop.cardTags.floorTag && (
                      <span
                        className={`hidden sm:inline-block rounded border px-1.5 py-0.5 text-[9px] font-semibold ${
                          FLOOR_RARITY_PILL[
                            activePreviewItem.prop.cardTags.floorTag.rarity
                          ]
                        }`}
                      >
                        {activePreviewItem.prop.cardTags.floorTag.label}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(activePreviewItem.key)}
                      aria-label="Favoritar imóvel"
                      className="rounded-md border p-1 hover:bg-secondary"
                    >
                      <Heart
                        className={`h-3 w-3 ${
                          favoriteSet.has(activePreviewItem.key)
                            ? "fill-rose-500 text-rose-500"
                            : "text-muted-foreground"
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProperty(null);
                        onHoverProperty(null);
                      }}
                      aria-label="Fechar prévia do mapa"
                      className="rounded-md border p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {activePreviewItem.prop.cityCode === "BH" && (layers["Sam’s Club"] || layers["McDonald’s"]) && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    <span>Em linha reta (aprox.)</span>
                    {closestPlaces(activePreviewItem.rawLat, activePreviewItem.rawLng)
                      .filter(place => layers[place.brand]).map(place => (
                        <button key={place.brand} type="button" className="inline-flex items-center gap-1 underline"
                          title={place.address} onClick={() => mapInstanceRef.current?.flyTo([place.lat, place.lng], 16)}>
                          <span aria-hidden="true" className="text-muted-foreground/60">·</span>
                          <span>{place.brand} {place.km.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km</span>
                        </button>
                      ))}
                  </div>
                )}
                <h4 className="truncate text-xs font-bold">
                  {activePreviewItem.prop.neighborhood} —{" "}
                  {activePreviewItem.prop.street}
                  {activePreviewItem.prop.streetNumber
                    ? `, ${activePreviewItem.prop.streetNumber}`
                    : ""}
                </h4>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="font-bold text-primary">
                      <Sparkles className="mr-0.5 inline h-3 w-3" />
                      {activePreviewItem.prop.finalScore.toFixed(1)} pts
                    </span>
                    <span className="font-bold">
                      R${" "}
                      {activePreviewItem.prop.totalMonthly.toLocaleString(
                        "pt-BR",
                      )}
                      /mês
                    </span>
                    <span className="font-sans text-[10.5px] text-muted-foreground">
                      {activePreviewItem.prop.areaM2}m² ·{" "}
                      {activePreviewItem.prop.bedrooms}Q ·{" "}
                      {activePreviewItem.prop.parkingSpaces}V
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onFocusCardInList(activePreviewItem.key)}
                      className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-0.5 text-[10.5px] font-semibold text-primary-foreground hover:opacity-90"
                    >
                      <ListFilter className="h-2.5 w-2.5" />
                      Na Lista
                    </button>
                    <a
                      href={activePreviewItem.prop.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-0.5 text-[10.5px] font-semibold hover:bg-secondary"
                    >
                      {getProviderName(activePreviewItem.prop.provider)}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
