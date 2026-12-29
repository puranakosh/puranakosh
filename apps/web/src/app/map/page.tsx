'use client';

import 'leaflet/dist/leaflet.css';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import type * as LeafletTypes from 'leaflet';
import {
  ArrowLeft,
  Compass,
  Layers,
  MapPin,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { CosmicCanvas } from '@/components/CosmicCanvas';
import { AmbientAudioToggle } from '@/components/AmbientAudioProvider';

const INDIA_CENTER: [number, number] = [20.5937, 78.9629];
const INDIA_ZOOM = 5;
const FETCH_TIMEOUT_MS = 6000;

interface StateCount {
  state: string;
  count: number;
}

interface MapPoint {
  slug: string;
  name_en: string;
  name_local: string | null;
  state: string;
  district: string;
  asi_p1371_id: string | null;
  latitude: number;
  longitude: number;
  has_deep_records: boolean;
}

interface MapResponse {
  count: number;
  states: StateCount[];
  points: MapPoint[];
}

type MapOutcome =
  | { status: 'ok'; data: MapResponse }
  | { status: 'offline'; apiBase: string }
  | { status: 'error'; statusCode: number; detail: string };

interface FetchState {
  key: string;
  outcome: MapOutcome;
}

function getApiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000').replace(
    /\/+$/,
    ''
  );
}

function formatCoordinates(latitude: number, longitude: number): string {
  const latDir = latitude >= 0 ? 'N' : 'S';
  const lonDir = longitude >= 0 ? 'E' : 'W';
  return `${Math.abs(latitude).toFixed(4)}° ${latDir}, ${Math.abs(longitude).toFixed(4)}° ${lonDir}`;
}

function HeritageAtlasContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<'cosmic' | 'parchment'>('cosmic');
  const [fetchState, setFetchState] = useState<FetchState | null>(null);
  const [lastKnownStates, setLastKnownStates] = useState<StateCount[]>([]);
  const [selectedPoint, setSelectedPoint] = useState<MapPoint | null>(null);
  const [mapReadyVersion, setMapReadyVersion] = useState(0);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof LeafletTypes | null>(null);
  const mapRef = useRef<LeafletTypes.Map | null>(null);
  const markerLayerRef = useRef<LeafletTypes.LayerGroup | null>(null);
  const lastFitKeyRef = useRef<string | null>(null);

  const isCosmic = mode === 'cosmic';
  const selectedState = searchParams.get('state')?.trim() || null;
  const deepOnly = searchParams.get('has_deep_records') === 'true';

  const queryParams = new URLSearchParams();
  if (selectedState) {
    queryParams.set('state', selectedState);
  }
  if (deepOnly) {
    queryParams.set('has_deep_records', 'true');
  }
  const requestKey = queryParams.toString();

  // Initialize Leaflet client-side only (no SSR crashes, circleMarker pins only).
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    let cancelled = false;

    const initMap = async () => {
      const leafletModule = (await import('leaflet')) as typeof LeafletTypes & {
        default?: typeof LeafletTypes;
      };
      const L = leafletModule.default ?? leafletModule;
      if (cancelled || !mapContainerRef.current || mapRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: INDIA_CENTER,
        zoom: INDIA_ZOOM,
        scrollWheelZoom: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 18,
      }).addTo(map);

      const markerLayer = L.layerGroup().addTo(map);

      leafletRef.current = L;
      mapRef.current = map;
      markerLayerRef.current = markerLayer;
      setMapReadyVersion((v) => v + 1);
    };

    void initMap();

    return () => {
      cancelled = true;
      lastFitKeyRef.current = null;
      markerLayerRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      leafletRef.current = null;
    };
  }, []);

  // Fetch filtered map pins from FastAPI GET /sites/map.
  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      FETCH_TIMEOUT_MS
    );
    const apiBase = getApiBase();
    const endpoint = requestKey
      ? `${apiBase}/sites/map?${requestKey}`
      : `${apiBase}/sites/map`;
    let active = true;

    const loadPoints = async () => {
      try {
        const res = await fetch(endpoint, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!active) return;

        if (!res.ok) {
          let detail = 'Unexpected response from the Puranakosh API.';
          try {
            const payload = (await res.json()) as { detail?: unknown };
            if (typeof payload.detail === 'string' && payload.detail.trim()) {
              detail = payload.detail;
            }
          } catch {
            // Ignore non-JSON error bodies.
          }
          setFetchState({
            key: requestKey,
            outcome: { status: 'error', statusCode: res.status, detail },
          });
          return;
        }

        const data = (await res.json()) as MapResponse;
        const normalized: MapResponse = {
          count: typeof data.count === 'number' ? data.count : 0,
          states: Array.isArray(data.states) ? data.states : [],
          points: Array.isArray(data.points) ? data.points : [],
        };
        setLastKnownStates(normalized.states);
        setFetchState({
          key: requestKey,
          outcome: { status: 'ok', data: normalized },
        });
        setSelectedPoint((prev) =>
          prev && normalized.points.some((pt) => pt.slug === prev.slug)
            ? prev
            : null
        );
      } catch {
        if (!active) return;
        setFetchState({
          key: requestKey,
          outcome: { status: 'offline', apiBase },
        });
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    void loadPoints();

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [requestKey]);

  const isLoading = fetchState === null || fetchState.key !== requestKey;
  const currentOutcome = fetchState?.key === requestKey ? fetchState.outcome : null;
  const okData = currentOutcome?.status === 'ok' ? currentOutcome.data : null;
  const states = okData ? okData.states : lastKnownStates;
  const totalAllSites = states.reduce((acc, item) => acc + item.count, 0);
  const points = useMemo(() => okData?.points ?? [], [okData]);
  const deepCount = useMemo(
    () => points.filter((pt) => pt.has_deep_records).length,
    [points]
  );

  // Plot lightweight L.circleMarker pins (stub markers underneath, gold deep markers on top).
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (mapReadyVersion === 0 || !L || !map || !layer || !okData) return;

    layer.clearLayers();

    const stubPoints = points.filter((pt) => !pt.has_deep_records);
    const deepPoints = points.filter((pt) => pt.has_deep_records);

    const addMarker = (pt: MapPoint, isDeep: boolean) => {
      const marker = L.circleMarker([pt.latitude, pt.longitude], {
        radius: isDeep ? 9 : 4.5,
        color: isDeep
          ? isCosmic
            ? '#fef08a'
            : '#78350f'
          : isCosmic
          ? '#94a3b8'
          : '#57534e',
        weight: isDeep ? 2.5 : 1,
        opacity: isDeep ? 1 : 0.78,
        fillColor: isDeep ? '#d4af37' : isCosmic ? '#f59e0b' : '#b45309',
        fillOpacity: isDeep ? 0.95 : 0.45,
      });

      const tooltipNode = document.createElement('span');
      tooltipNode.textContent = pt.asi_p1371_id
        ? `${pt.name_en} (${pt.asi_p1371_id})`
        : pt.name_en;
      marker.bindTooltip(tooltipNode, { direction: 'top', offset: [0, -6] });

      marker.on('click', () => {
        setSelectedPoint(pt);
      });

      marker.addTo(layer);
      if (isDeep) {
        marker.bringToFront();
      }
    };

    for (const pt of stubPoints) {
      addMarker(pt, false);
    }
    for (const pt of deepPoints) {
      addMarker(pt, true);
    }

    // Re-fit bounds only when the filter set changes (never on theme toggle).
    if (lastFitKeyRef.current !== requestKey) {
      lastFitKeyRef.current = requestKey;
      if (!selectedState && !deepOnly) {
        map.setView(INDIA_CENTER, INDIA_ZOOM);
      } else if (points.length === 1) {
        map.setView([points[0].latitude, points[0].longitude], 11);
      } else if (points.length > 1) {
        const bounds = L.latLngBounds(
          points.map((pt) => [pt.latitude, pt.longitude] as [number, number])
        );
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 11 });
      } else {
        map.setView(INDIA_CENTER, INDIA_ZOOM);
      }
    }
  }, [deepOnly, isCosmic, mapReadyVersion, okData, points, requestKey, selectedState]);

  const updateFilters = (next: { state?: string | null; deep?: boolean }) => {
    const params = new URLSearchParams();
    const targetState = next.state === undefined ? selectedState : next.state;
    const targetDeep = next.deep === undefined ? deepOnly : next.deep;

    if (targetState) {
      params.set('state', targetState);
    }
    if (targetDeep) {
      params.set('has_deep_records', 'true');
    }

    const qs = params.toString();
    router.replace(qs ? `/map?${qs}` : '/map', { scroll: false });
  };

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden transition-colors duration-300 ${
        isCosmic ? 'text-amber-50' : 'text-stone-900'
      }`}
    >
      <CosmicCanvas mode={mode} warping={false} />

      {/* Top Bar */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="Puranakosh emblem"
              className="h-9 w-9 rounded-full border border-amber-400/50 bg-slate-950/70 object-contain p-0.5"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <span className="text-base font-semibold tracking-wide">
              Puranakosh
            </span>
          </Link>
          <Link
            href="/"
            className={`hidden items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md transition sm:inline-flex ${
              isCosmic
                ? 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                : 'border-stone-400/40 bg-white/80 text-stone-800 hover:bg-white'
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Search Home
          </Link>
          <Link
            href="/explore"
            className={`hidden items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md transition sm:inline-flex ${
              isCosmic
                ? 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                : 'border-stone-400/40 bg-white/80 text-stone-800 hover:bg-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Explore Archive
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <AmbientAudioToggle />
          <button
            type="button"
            onClick={() => setMode(isCosmic ? 'parchment' : 'cosmic')}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur-md transition ${
              isCosmic
                ? 'border-amber-300/30 bg-slate-900/60 text-amber-100 hover:border-amber-300/60'
                : 'border-stone-400/50 bg-[#f6f1e6]/90 text-stone-800 hover:bg-[#efe7d6]'
            }`}
          >
            {isCosmic ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
            {isCosmic ? 'Parchment Mode' : 'Cosmic Mode'}
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6">
        {/* Controls Panel */}
        <section
          className={`rounded-3xl border p-5 shadow-2xl backdrop-blur-xl sm:p-7 ${
            isCosmic
              ? 'border-amber-300/20 bg-slate-950/60'
              : 'border-stone-300/80 bg-[#fdfbf7]/92'
          }`}
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p
                className={`text-xs font-semibold uppercase tracking-[0.2em] ${
                  isCosmic ? 'text-amber-300/90' : 'text-amber-800'
                }`}
              >
                PostGIS Spatial Index · OpenStreetMap
              </p>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-4xl">
                Heritage Atlas
              </h1>
              <p
                className={`mt-1.5 max-w-2xl text-sm ${
                  isCosmic ? 'text-slate-300' : 'text-stone-600'
                }`}
              >
                Interactive map of indexed ASI P1371 monuments. Gold markers indicate full 3-layer archives; click any pin to inspect details.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                  isCosmic
                    ? 'border-amber-300/30 bg-amber-400/10 text-amber-100'
                    : 'border-amber-800/30 bg-amber-50 text-amber-950'
                }`}
              >
                {isLoading
                  ? 'Loading pins…'
                  : okData
                  ? `${okData.count} ${okData.count === 1 ? 'monument' : 'monuments'} plotted`
                  : 'Atlas unavailable'}
              </span>

              <button
                type="button"
                aria-pressed={deepOnly}
                onClick={() => updateFilters({ deep: !deepOnly })}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  deepOnly
                    ? isCosmic
                      ? 'border-amber-300 bg-amber-400/25 text-amber-100 ring-1 ring-amber-300/60'
                      : 'border-amber-700 bg-amber-200/90 text-amber-950 ring-1 ring-amber-600/50'
                    : isCosmic
                    ? 'border-amber-400/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                    : 'border-amber-700/30 bg-amber-50 text-amber-900 hover:bg-amber-100'
                }`}
              >
                <Layers className="h-4 w-4" />
                Deep 3-Layer Archives Only
              </button>
            </div>
          </div>

          {/* State Filter Pills */}
          <div
            role="group"
            aria-label="Filter map pins by state"
            className="mt-5 flex flex-wrap gap-2"
          >
            <button
              type="button"
              aria-pressed={selectedState === null}
              onClick={() => updateFilters({ state: null })}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                selectedState === null
                  ? isCosmic
                    ? 'border-amber-400 bg-amber-400/20 text-amber-100'
                    : 'border-amber-700 bg-amber-200/80 text-amber-950'
                  : isCosmic
                  ? 'border-white/15 bg-white/5 text-slate-300 hover:border-white/30'
                  : 'border-stone-300 bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {totalAllSites > 0 ? `All (${totalAllSites})` : 'All'}
            </button>
            {states.map((item) => {
              const active =
                selectedState !== null &&
                selectedState.toLowerCase() === item.state.toLowerCase();
              return (
                <button
                  key={item.state}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateFilters({ state: item.state })}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    active
                      ? isCosmic
                        ? 'border-amber-400 bg-amber-400/20 text-amber-100'
                        : 'border-amber-700 bg-amber-200/80 text-amber-950'
                      : isCosmic
                      ? 'border-white/15 bg-white/5 text-slate-300 hover:border-white/30'
                      : 'border-stone-300 bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {item.state} ({item.count})
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div
            className={`mt-4 flex flex-wrap items-center gap-4 text-xs ${
              isCosmic ? 'text-slate-300' : 'text-stone-700'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-3.5 w-3.5 rounded-full border-2 border-amber-200 bg-[#d4af37]"
              />
              Full 3-Layer Record{okData ? ` (${deepCount})` : ''}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-full border border-slate-400 bg-amber-500/60"
              />
              ASI Registry Stub
            </span>
          </div>
        </section>

        {/* Map & Selected Pin Panel */}
        <section
          aria-label="Interactive Heritage Map"
          className={`rounded-3xl border p-4 shadow-xl backdrop-blur-xl sm:p-5 ${
            isCosmic
              ? 'border-amber-300/20 bg-slate-950/65'
              : 'border-stone-300/80 bg-[#fdfbf7]/92'
          }`}
        >
          {currentOutcome?.status === 'offline' && (
            <div
              className={`mb-4 rounded-2xl border p-4 text-sm ${
                isCosmic
                  ? 'border-rose-400/30 bg-rose-950/30 text-rose-100'
                  : 'border-rose-300 bg-rose-50 text-rose-900'
              }`}
            >
              <p className="font-semibold">Unable to reach Puranakosh API</p>
              <p className="mt-1 text-xs opacity-90">
                Could not connect to{' '}
                <code className="rounded bg-black/15 px-1 py-0.5">
                  {currentOutcome.apiBase}
                </code>
                . Ensure FastAPI and PostgreSQL are running, then refresh this page.
              </p>
            </div>
          )}

          {currentOutcome?.status === 'error' && (
            <div
              className={`mb-4 rounded-2xl border p-4 text-sm ${
                isCosmic
                  ? 'border-rose-400/30 bg-rose-950/30 text-rose-100'
                  : 'border-rose-300 bg-rose-50 text-rose-900'
              }`}
            >
              <p className="font-semibold">API error ({currentOutcome.statusCode})</p>
              <p className="mt-1 text-xs opacity-90">{currentOutcome.detail}</p>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            <div
              ref={mapContainerRef}
              aria-label="Leaflet map of Indian ASI monuments"
              className="z-0 h-[440px] w-full overflow-hidden rounded-2xl border border-amber-300/20 bg-slate-900 sm:h-[560px]"
            />

            <aside
              aria-label="Selected monument details"
              className={`flex flex-col justify-between rounded-2xl border p-5 ${
                isCosmic
                  ? 'border-white/15 bg-slate-900/75'
                  : 'border-stone-300 bg-white'
              }`}
            >
              {selectedPoint ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        selectedPoint.has_deep_records
                          ? isCosmic
                            ? 'border-amber-300/50 bg-[#d4af37]/20 text-amber-200'
                            : 'border-amber-700/40 bg-amber-100 text-amber-950'
                          : isCosmic
                          ? 'border-white/20 bg-white/10 text-slate-200'
                          : 'border-stone-300 bg-stone-100 text-stone-700'
                      }`}
                    >
                      {selectedPoint.has_deep_records
                        ? 'Full 3-Layer Record'
                        : 'ASI Registry Stub'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedPoint(null)}
                      aria-label="Clear selected monument"
                      className="rounded-full p-1 opacity-70 transition hover:opacity-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div>
                    <h2 className="text-lg font-semibold leading-snug">
                      {selectedPoint.name_en}
                    </h2>
                    {selectedPoint.name_local && (
                      <p
                        className={`mt-1 text-sm ${
                          isCosmic ? 'text-amber-200/85' : 'text-amber-900/85'
                        }`}
                      >
                        {selectedPoint.name_local}
                      </p>
                    )}
                  </div>

                  <dl
                    className={`space-y-2 border-t pt-3 text-xs ${
                      isCosmic
                        ? 'border-white/10 text-slate-300'
                        : 'border-stone-200 text-stone-700'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-75" />
                      <div>
                        <dt className="sr-only">Location</dt>
                        <dd>
                          {selectedPoint.district}, {selectedPoint.state}
                        </dd>
                      </div>
                    </div>
                    {selectedPoint.asi_p1371_id && (
                      <div>
                        <dt className="text-[11px] uppercase tracking-[0.12em] opacity-70">
                          ASI P1371 ID
                        </dt>
                        <dd className="mt-0.5 font-mono text-xs font-medium">
                          {selectedPoint.asi_p1371_id}
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-[11px] uppercase tracking-[0.12em] opacity-70">
                        Coordinates
                      </dt>
                      <dd className="mt-0.5 font-mono text-xs">
                        {formatCoordinates(
                          selectedPoint.latitude,
                          selectedPoint.longitude
                        )}
                      </dd>
                    </div>
                  </dl>

                  <Link
                    href={`/sites/${encodeURIComponent(selectedPoint.slug)}`}
                    className="inline-flex w-full items-center justify-center rounded-full bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
                  >
                    Open Record →
                  </Link>
                </div>
              ) : (
                <div className="space-y-3 text-sm">
                  <p className="font-semibold">Select a monument pin</p>
                  <p
                    className={`text-xs leading-relaxed ${
                      isCosmic ? 'text-slate-400' : 'text-stone-600'
                    }`}
                  >
                    Click any marker on the map to preview its regional name, ASI P1371 identifier, and archive status.
                  </p>
                  <div className="space-y-2 pt-2 text-xs">
                    <p
                      className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${
                        isCosmic ? 'text-amber-300/80' : 'text-amber-800'
                      }`}
                    >
                      Featured Deep Archives
                    </p>
                    <Link
                      href="/sites/lepakshi-veerabhadra-temple"
                      className={`block rounded-xl border px-3 py-2 transition ${
                        isCosmic
                          ? 'border-amber-300/25 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20'
                          : 'border-amber-800/25 bg-amber-50 text-amber-950 hover:bg-amber-100'
                      }`}
                    >
                      Lepakshi Veerabhadra Temple · N-AP-8
                    </Link>
                    <Link
                      href="/sites/konark-sun-temple"
                      className={`block rounded-xl border px-3 py-2 transition ${
                        isCosmic
                          ? 'border-amber-300/25 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20'
                          : 'border-amber-800/25 bg-amber-50 text-amber-950 hover:bg-amber-100'
                      }`}
                    >
                      Konark Sun Temple · N-OR-78
                    </Link>
                  </div>
                </div>
              )}

              <p
                className={`mt-4 border-t pt-3 text-[11px] ${
                  isCosmic
                    ? 'border-white/10 text-slate-400'
                    : 'border-stone-200 text-stone-500'
                }`}
              >
                Tiles © OpenStreetMap contributors · Zero API key required
              </p>
            </aside>
          </div>
        </section>
      </main>

      <footer className="relative z-10 mx-auto max-w-6xl px-4 pb-6 pt-2 text-center text-[11px] opacity-75">
        Independent non-profit open archive · Not an official ASI portal · Indian Copyright Act (1957) Sec. 28 compliant
      </footer>
    </div>
  );
}

function MapFallback() {
  return (
    <div className="min-h-screen bg-[#070b1a] px-4 py-8 text-amber-50 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-5 animate-pulse">
        <div className="h-36 rounded-3xl border border-amber-300/20 bg-slate-950/60" />
        <div className="h-[520px] rounded-3xl border border-white/10 bg-slate-950/60" />
      </div>
    </div>
  );
}

export default function HeritageAtlasPage() {
  return (
    <Suspense fallback={<MapFallback />}>
      <HeritageAtlasContent />
    </Suspense>
  );
}
