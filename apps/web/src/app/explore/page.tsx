'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Layers,
  Map as MapIcon,
  MapPin,
  Moon,
  Sun,
} from 'lucide-react';
import { CosmicCanvas } from '@/components/CosmicCanvas';
import { AmbientAudioToggle } from '@/components/AmbientAudioProvider';

const PAGE_SIZE = 24;
const FETCH_TIMEOUT_MS = 5000;

interface StateCount {
  state: string;
  count: number;
}

interface SiteListItem {
  id: string;
  slug: string;
  name_en: string;
  name_local: string | null;
  asi_p1371_id: string | null;
  state: string;
  district: string;
  protection_status: string | null;
  architectural_style: string | null;
  has_deep_records: boolean;
}

interface SitesListResponse {
  total: number;
  limit: number;
  offset: number;
  states: StateCount[];
  results: SiteListItem[];
}

type ExploreOutcome =
  | { status: 'ok'; data: SitesListResponse }
  | { status: 'offline'; apiBase: string }
  | { status: 'error'; statusCode: number; detail: string };

interface FetchState {
  key: string;
  outcome: ExploreOutcome;
}

function getApiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000').replace(
    /\/+$/,
    ''
  );
}

function ExploreContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<'cosmic' | 'parchment'>('cosmic');
  const [fetchState, setFetchState] = useState<FetchState | null>(null);
  const [lastKnownStates, setLastKnownStates] = useState<StateCount[]>([]);

  const isCosmic = mode === 'cosmic';
  const selectedState = searchParams.get('state')?.trim() || null;
  const deepOnly = searchParams.get('has_deep_records') === 'true';
  const rawOffset = Number.parseInt(searchParams.get('offset') ?? '0', 10);
  const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? rawOffset : 0;

  const queryParams = new URLSearchParams();
  if (selectedState) {
    queryParams.set('state', selectedState);
  }
  if (deepOnly) {
    queryParams.set('has_deep_records', 'true');
  }
  queryParams.set('limit', String(PAGE_SIZE));
  queryParams.set('offset', String(offset));
  const requestKey = queryParams.toString();

  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      FETCH_TIMEOUT_MS
    );
    const apiBase = getApiBase();
    const endpoint = `${apiBase}/sites?${requestKey}`;
    let active = true;

    const loadSites = async () => {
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

        const data = (await res.json()) as SitesListResponse;
        const normalized: SitesListResponse = {
          total: typeof data.total === 'number' ? data.total : 0,
          limit: typeof data.limit === 'number' ? data.limit : PAGE_SIZE,
          offset: typeof data.offset === 'number' ? data.offset : offset,
          states: Array.isArray(data.states) ? data.states : [],
          results: Array.isArray(data.results) ? data.results : [],
        };
        setLastKnownStates(normalized.states);
        setFetchState({
          key: requestKey,
          outcome: { status: 'ok', data: normalized },
        });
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

    void loadSites();

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [offset, requestKey]);

  const updateFilters = (next: {
    state?: string | null;
    deep?: boolean;
    nextOffset?: number;
  }) => {
    const params = new URLSearchParams();
    const targetState =
      next.state === undefined ? selectedState : next.state;
    const targetDeep = next.deep === undefined ? deepOnly : next.deep;
    const targetOffset = next.nextOffset === undefined ? 0 : next.nextOffset;

    if (targetState) {
      params.set('state', targetState);
    }
    if (targetDeep) {
      params.set('has_deep_records', 'true');
    }
    if (targetOffset > 0) {
      params.set('offset', String(targetOffset));
    }

    const qs = params.toString();
    router.replace(qs ? `/explore?${qs}` : '/explore', { scroll: false });
  };

  const isLoading = fetchState === null || fetchState.key !== requestKey;
  const currentOutcome = fetchState?.key === requestKey ? fetchState.outcome : null;
  const okData = currentOutcome?.status === 'ok' ? currentOutcome.data : null;
  const states = okData ? okData.states : lastKnownStates;
  const totalAllSites = states.reduce((acc, item) => acc + item.count, 0);
  const totalMatching = okData?.total ?? 0;
  const results = okData?.results ?? [];

  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
  const totalPages = Math.max(1, Math.ceil(totalMatching / PAGE_SIZE));
  const rangeStart = totalMatching === 0 ? 0 : offset + 1;
  const rangeEnd = Math.min(offset + results.length, totalMatching);
  const hasPrev = offset > 0;
  const hasNext = offset + PAGE_SIZE < totalMatching;

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden transition-colors duration-300 ${
        isCosmic ? 'text-amber-50' : 'text-stone-900'
      }`}
    >
      <CosmicCanvas mode={mode} warping={false} />

      {/* Top Bar */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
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
            href="/map"
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md transition ${
              isCosmic
                ? 'border-amber-300/30 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20'
                : 'border-amber-800/30 bg-amber-50 text-amber-950 hover:bg-amber-100'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Heritage Atlas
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

      <main className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Hero & Filters Panel */}
        <section
          className={`rounded-3xl border p-6 shadow-2xl backdrop-blur-xl sm:p-8 ${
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
                ASI P1371 Monument Directory
              </p>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-4xl">
                Monument Explorer
              </h1>
              <p
                className={`mt-2 max-w-2xl text-sm ${
                  isCosmic ? 'text-slate-300' : 'text-stone-600'
                }`}
              >
                Browse indexed Archaeological Survey of India monuments by state. Deeply researched 3-layer archives appear first.
              </p>
            </div>

            <button
              type="button"
              aria-pressed={deepOnly}
              onClick={() => updateFilters({ deep: !deepOnly, nextOffset: 0 })}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                deepOnly
                  ? isCosmic
                    ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-400/50'
                    : 'border-emerald-700 bg-emerald-100 text-emerald-950 ring-1 ring-emerald-600/40'
                  : isCosmic
                  ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                  : 'border-emerald-700/30 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              <Layers className="h-4 w-4" />
              Deep 3-Layer Archives Only
            </button>
          </div>

          {/* State Filter Pills */}
          <div
            role="group"
            aria-label="Filter monuments by state"
            className="mt-6 flex flex-wrap gap-2"
          >
            <button
              type="button"
              aria-pressed={selectedState === null}
              onClick={() => updateFilters({ state: null, nextOffset: 0 })}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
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
                  onClick={() =>
                    updateFilters({ state: item.state, nextOffset: 0 })
                  }
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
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
        </section>

        {/* Results Meta & Grid */}
        <section
          aria-label="Monument results"
          className={`rounded-3xl border p-5 shadow-xl backdrop-blur-xl sm:p-7 ${
            isCosmic
              ? 'border-amber-300/15 bg-slate-950/65'
              : 'border-stone-300/80 bg-[#fdfbf7]/92'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-current/10 pb-3 text-xs">
            <p className={isCosmic ? 'text-slate-300' : 'text-stone-700'}>
              {isLoading ? (
                'Loading monuments…'
              ) : okData ? (
                <>
                  Showing <span className="font-semibold">{rangeStart}–{rangeEnd}</span> of{' '}
                  <span className="font-semibold">{totalMatching}</span> monument
                  {totalMatching === 1 ? '' : 's'}
                  {selectedState ? ` in ${selectedState}` : ''}
                  {deepOnly ? ' (deep 3-layer records)' : ''}
                </>
              ) : (
                'Monument directory status'
              )}
            </p>
            {okData && totalMatching > 0 && (
              <span className={isCosmic ? 'text-slate-400' : 'text-stone-500'}>
                Page {currentPage} of {totalPages}
              </span>
            )}
          </div>

          {isLoading && (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 animate-pulse">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className={`h-36 rounded-2xl border ${
                    isCosmic
                      ? 'border-white/10 bg-white/5'
                      : 'border-stone-200 bg-stone-100'
                  }`}
                />
              ))}
            </div>
          )}

          {!isLoading && currentOutcome?.status === 'offline' && (
            <div
              className={`mt-5 rounded-2xl border p-5 text-sm ${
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

          {!isLoading && currentOutcome?.status === 'error' && (
            <div
              className={`mt-5 rounded-2xl border p-5 text-sm ${
                isCosmic
                  ? 'border-rose-400/30 bg-rose-950/30 text-rose-100'
                  : 'border-rose-300 bg-rose-50 text-rose-900'
              }`}
            >
              <p className="font-semibold">
                API error ({currentOutcome.statusCode})
              </p>
              <p className="mt-1 text-xs opacity-90">{currentOutcome.detail}</p>
            </div>
          )}

          {!isLoading && okData && results.length === 0 && (
            <div
              className={`mt-5 rounded-2xl border p-6 text-center text-sm ${
                isCosmic
                  ? 'border-amber-300/20 bg-amber-950/25 text-amber-100'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
              }`}
            >
              <p className="font-medium">No monuments match the current filters.</p>
              <button
                type="button"
                onClick={() => updateFilters({ state: null, deep: false, nextOffset: 0 })}
                className={`mt-3 rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                  isCosmic
                    ? 'border-amber-300/40 bg-amber-400/15 text-amber-100 hover:bg-amber-400/25'
                    : 'border-amber-800/30 bg-white text-amber-950 hover:bg-amber-100'
                }`}
              >
                Reset Filters
              </button>
            </div>
          )}

          {!isLoading && okData && results.length > 0 && (
            <>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {results.map((site) => (
                  <Link
                    key={site.id}
                    href={`/sites/${encodeURIComponent(site.slug)}`}
                    className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                      site.has_deep_records
                        ? isCosmic
                          ? 'border-emerald-400/40 bg-slate-900/80 hover:border-emerald-300 hover:bg-slate-900'
                          : 'border-emerald-600/40 bg-emerald-50/50 hover:border-emerald-700 hover:bg-emerald-50'
                        : isCosmic
                        ? 'border-white/12 bg-slate-900/60 hover:border-amber-300/45 hover:bg-slate-900/85'
                        : 'border-stone-300/80 bg-white hover:border-amber-700/45 hover:bg-amber-50/40'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {site.asi_p1371_id && (
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium ${
                              isCosmic
                                ? 'border-sky-400/35 bg-sky-500/15 text-sky-200'
                                : 'border-sky-300 bg-sky-100 text-sky-900'
                            }`}
                          >
                            {site.asi_p1371_id}
                          </span>
                        )}
                        {site.has_deep_records && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              isCosmic
                                ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                                : 'border-emerald-600/40 bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            <Layers className="h-3 w-3" />
                            Full 3-Layer Record
                          </span>
                        )}
                      </div>

                      <h2
                        className={`mt-3 text-base font-semibold leading-snug group-hover:underline group-hover:underline-offset-4 ${
                          isCosmic ? 'text-amber-50' : 'text-stone-900'
                        }`}
                      >
                        {site.name_en}
                      </h2>

                      {site.name_local && (
                        <p
                          className={`mt-1 text-sm ${
                            isCosmic ? 'text-amber-200/85' : 'text-amber-900/85'
                          }`}
                        >
                          {site.name_local}
                        </p>
                      )}
                    </div>

                    <div
                      className={`mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs ${
                        isCosmic
                          ? 'border-white/10 text-slate-300'
                          : 'border-stone-200 text-stone-600'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        {site.district}, {site.state}
                      </span>
                      {site.architectural_style && (
                        <span className="truncate text-[11px] opacity-80">
                          {site.architectural_style}
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>

              {/* Pagination Controls */}
              <nav
                aria-label="Pagination"
                className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-current/10 pt-4"
              >
                <button
                  type="button"
                  disabled={!hasPrev}
                  onClick={() =>
                    updateFilters({
                      nextOffset: Math.max(0, offset - PAGE_SIZE),
                    })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${
                    isCosmic
                      ? 'border-amber-300/30 bg-slate-900/70 text-amber-100 hover:bg-amber-400/15'
                      : 'border-stone-400/50 bg-white text-stone-800 hover:bg-stone-100'
                  }`}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>

                <span
                  className={`text-xs ${
                    isCosmic ? 'text-slate-300' : 'text-stone-700'
                  }`}
                >
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  type="button"
                  disabled={!hasNext}
                  onClick={() =>
                    updateFilters({ nextOffset: offset + PAGE_SIZE })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${
                    isCosmic
                      ? 'border-amber-300/30 bg-slate-900/70 text-amber-100 hover:bg-amber-400/15'
                      : 'border-stone-400/50 bg-white text-stone-800 hover:bg-stone-100'
                  }`}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            </>
          )}
        </section>
      </main>

      <footer className="relative z-10 mx-auto max-w-6xl px-4 pb-6 pt-2 text-center text-[11px] opacity-75">
        Independent non-profit open archive · Not an official ASI portal · Indian Copyright Act (1957) Sec. 28 compliant
      </footer>
    </div>
  );
}

function ExploreFallback() {
  return (
    <div className="min-h-screen bg-[#070b1a] px-4 py-8 text-amber-50 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
        <div className="h-40 rounded-3xl border border-amber-300/20 bg-slate-950/60" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 rounded-2xl border border-white/10 bg-slate-950/60"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<ExploreFallback />}>
      <ExploreContent />
    </Suspense>
  );
}
