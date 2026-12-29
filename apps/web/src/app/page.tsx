'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  Sparkles,
  BookOpen,
  ScrollText,
  Film,
  Sun,
  Moon,
  ShieldCheck,
  UserCheck,
  ExternalLink,
  Compass,
  Map as MapIcon,
} from 'lucide-react';
import { CosmicCanvas } from '@/components/CosmicCanvas';
import { AmbientAudioToggle } from '@/components/AmbientAudioProvider';

type ModeChip = 'all' | 'asi' | 'purana' | 'visual';

const DEFAULT_SITE_SLUG = 'lepakshi-veerabhadra-temple';
const WARP_PULSE_MS = 900;
const SEARCH_TIMEOUT_MS = 2500;
const RAG_TIMEOUT_MS = 4000;

const LAYER_PARAM_BY_CHIP: Record<ModeChip, string> = {
  all: 'all',
  asi: 'asi',
  purana: 'purana',
  visual: 'visual',
};

const RAG_LAYER_BY_CHIP: Record<ModeChip, string> = {
  all: 'all',
  asi: 'asi_and_epigraphy',
  purana: 'sthala_purana_and_vedic',
  visual: 'all',
};

interface SearchResultItem {
  slug?: unknown;
}

interface SearchResponse {
  results?: SearchResultItem[];
}

interface RagSiteRef {
  slug: string;
  name_en: string;
  asi_p1371_id: string | null;
  state: string;
}

interface RagCitationRef {
  id: string;
  title: string;
  author: string;
  publication_year: number | null;
  is_public_domain: boolean;
  source_url: string | null;
}

interface RagResultItem {
  id: string;
  layer_type: string;
  content_text: string;
  metadata: Record<string, unknown> | null;
  score: number | null;
  distance: number | null;
  site: RagSiteRef;
  citation: RagCitationRef;
}

interface RagSearchResponse {
  query: string;
  layer: string;
  engine: string;
  count: number;
  results: RagResultItem[];
}

type RagState =
  | { status: 'loading'; query: string }
  | {
      status: 'ok';
      query: string;
      engine: string;
      count: number;
      results: RagResultItem[];
    }
  | { status: 'offline'; query: string; apiBase: string }
  | { status: 'error'; query: string; statusCode: number; detail: string };

function getApiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000').replace(
    /\/+$/,
    ''
  );
}

function isSafeHttpUrl(url: string | null): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

function getRagLayerBadge(
  layerType: string,
  isCosmic: boolean
): { label: string; className: string } {
  const normalized = layerType.trim().toLowerCase();
  if (
    normalized === 'asi_and_epigraphy' ||
    normalized === 'asi' ||
    normalized === 'layer_1'
  ) {
    return {
      label: 'Layer 1 · ASI & Epigraphy',
      className: isCosmic
        ? 'border-sky-400/35 bg-sky-500/15 text-sky-200'
        : 'border-sky-300 bg-sky-100 text-sky-900',
    };
  }
  if (
    normalized === 'sthala_purana_and_vedic' ||
    normalized === 'purana' ||
    normalized === 'layer_2'
  ) {
    return {
      label: 'Layer 2 · Sthala Purana & Vedic',
      className: isCosmic
        ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
        : 'border-amber-300 bg-amber-100 text-amber-950',
    };
  }
  if (
    normalized === 'correlation' ||
    normalized === 'correlations' ||
    normalized === 'scholarly_correlation' ||
    normalized === 'layer_3'
  ) {
    return {
      label: 'Layer 3 · Correlation',
      className: isCosmic
        ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
        : 'border-emerald-300 bg-emerald-100 text-emerald-900',
    };
  }
  return {
    label: layerType,
    className: isCosmic
      ? 'border-white/20 bg-white/10 text-slate-200'
      : 'border-stone-300 bg-stone-200 text-stone-800',
  };
}

function toSiteSlug(input: string): string {
  const normalized = input
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return normalized || DEFAULT_SITE_SLUG;
}

async function resolveSiteSlug(
  rawQuery: string,
  chip: ModeChip,
  signal: AbortSignal
): Promise<string> {
  const fallbackSlug = toSiteSlug(rawQuery);
  const apiBase = getApiBase();
  const layer = LAYER_PARAM_BY_CHIP[chip];
  const endpoint = `${apiBase}/search?q=${encodeURIComponent(rawQuery)}&layer=${encodeURIComponent(layer)}&limit=5`;

  try {
    const res = await fetch(endpoint, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return fallbackSlug;
    }
    const payload = (await res.json()) as SearchResponse;
    const firstSlug = payload.results?.[0]?.slug;
    if (typeof firstSlug === 'string' && firstSlug.trim().length > 0) {
      return firstSlug.trim();
    }
    return fallbackSlug;
  } catch {
    return fallbackSlug;
  }
}

const CHIPS: { id: ModeChip; label: string; icon: typeof Search }[] = [
  { id: 'all', label: 'All Sources', icon: Sparkles },
  { id: 'asi', label: 'ASI & Epigraphy', icon: ShieldCheck },
  { id: 'purana', label: 'Sthala Purana & Vedic', icon: ScrollText },
  { id: 'visual', label: 'Visual Story', icon: Film },
];

export default function HomePage() {
  const router = useRouter();
  const warpTimerRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const searchRunIdRef = useRef(0);
  const [mode, setMode] = useState<'cosmic' | 'parchment'>('cosmic');
  const [chip, setChip] = useState<ModeChip>('all');
  const [query, setQuery] = useState('');
  const [warping, setWarping] = useState(false);
  const [sessionRole, setSessionRole] = useState<'guest' | 'scholar'>('guest');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [ragState, setRagState] = useState<RagState | null>(null);

  const isCosmic = mode === 'cosmic';
  const ragLoading = ragState?.status === 'loading';

  const cancelPendingRequests = () => {
    searchRunIdRef.current += 1;
    if (warpTimerRef.current !== null) {
      window.clearTimeout(warpTimerRef.current);
      warpTimerRef.current = null;
    }
    if (abortControllerRef.current !== null) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      searchRunIdRef.current += 1;
      if (warpTimerRef.current !== null) {
        window.clearTimeout(warpTimerRef.current);
        warpTimerRef.current = null;
      }
      if (abortControllerRef.current !== null) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, []);

  const onSearch = async (e: FormEvent) => {
    e.preventDefault();
    cancelPendingRequests();
    const runId = searchRunIdRef.current;

    const rawQuery = query.trim();
    const displayQuery = rawQuery || 'Lepakshi Veerabhadra Temple';
    const startedAt = performance.now();

    setRagState(null);
    setWarping(true);
    setStatusNote(
      `Retrieving verified [${CHIPS.find((c) => c.id === chip)?.label}] chunks for "${displayQuery}" — strict 3-layer citation check active.`
    );

    let targetSlug = DEFAULT_SITE_SLUG;
    if (rawQuery.length > 0) {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);
      try {
        targetSlug = await resolveSiteSlug(rawQuery, chip, controller.signal);
      } finally {
        window.clearTimeout(timeoutId);
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    }

    if (runId !== searchRunIdRef.current) {
      return;
    }

    const remainingMs = Math.max(0, WARP_PULSE_MS - (performance.now() - startedAt));
    const destination = `/sites/${encodeURIComponent(targetSlug)}`;

    if (remainingMs === 0) {
      setWarping(false);
      router.push(destination);
      return;
    }

    warpTimerRef.current = window.setTimeout(() => {
      warpTimerRef.current = null;
      if (runId !== searchRunIdRef.current) {
        return;
      }
      setWarping(false);
      router.push(destination);
    }, remainingMs);
  };

  const onAskArchive = async () => {
    const rawQuery = query.trim();
    if (!rawQuery) {
      setStatusNote('Enter a question or topic to search cited archive passages.');
      return;
    }

    cancelPendingRequests();
    const runId = searchRunIdRef.current;
    const apiBase = getApiBase();
    const ragLayer = RAG_LAYER_BY_CHIP[chip];
    const endpoint = `${apiBase}/rag/search?q=${encodeURIComponent(rawQuery)}&layer=${encodeURIComponent(ragLayer)}&limit=5`;

    setWarping(false);
    setStatusNote(
      `Querying cited [${CHIPS.find((c) => c.id === chip)?.label}] archive passages for "${rawQuery}".`
    );
    setRagState({ status: 'loading', query: rawQuery });

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), RAG_TIMEOUT_MS);

    try {
      const res = await fetch(endpoint, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      if (runId !== searchRunIdRef.current) {
        return;
      }

      if (!res.ok) {
        let detail = 'Unexpected response from the Puranakosh RAG API.';
        try {
          const payload = (await res.json()) as { detail?: unknown };
          if (typeof payload.detail === 'string' && payload.detail.trim()) {
            detail = payload.detail;
          }
        } catch {
          // Ignore non-JSON error bodies.
        }
        setRagState({
          status: 'error',
          query: rawQuery,
          statusCode: res.status,
          detail,
        });
        return;
      }

      const payload = (await res.json()) as RagSearchResponse;
      const results = Array.isArray(payload.results) ? payload.results : [];
      setRagState({
        status: 'ok',
        query: rawQuery,
        engine: typeof payload.engine === 'string' ? payload.engine : 'postgres_fts',
        count: typeof payload.count === 'number' ? payload.count : results.length,
        results,
      });
    } catch {
      if (runId !== searchRunIdRef.current) {
        return;
      }
      setRagState({ status: 'offline', query: rawQuery, apiBase });
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden transition-colors duration-300 ${
        isCosmic ? 'text-amber-50' : 'text-stone-900'
      }`}
    >
      <CosmicCanvas mode={mode} warping={warping} />

      {/* Top Bar */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo.png"
            alt="Puranakosh emblem"
            className="h-9 w-9 rounded-full border border-amber-400/50 bg-slate-950/70 object-contain p-0.5"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div>
            <span className="text-base font-semibold tracking-wide">Puranakosh</span>
            <span
              className={`ml-2 hidden rounded-full px-2 py-0.5 text-[11px] sm:inline-block ${
                isCosmic
                  ? 'bg-amber-400/15 text-amber-200 border border-amber-400/30'
                  : 'bg-amber-900/10 text-amber-900 border border-amber-900/20'
              }`}
            >
              Open Non-Profit
            </span>
          </div>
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
            {isCosmic ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {isCosmic ? 'Parchment Mode' : 'Cosmic Mode'}
          </button>

          <button
            type="button"
            onClick={() => setShowAuthModal(true)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur-md transition ${
              isCosmic
                ? 'border-white/20 bg-white/10 text-white hover:bg-white/15'
                : 'border-stone-400/50 bg-white/80 text-stone-800 hover:bg-white'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            {sessionRole === 'scholar' ? 'Scholar' : 'Explorer'}
          </button>
        </div>
      </header>

      {/* Center Search & Explorer Entry */}
      <main
        className={`relative z-10 mx-auto flex min-h-[calc(100vh-140px)] flex-col items-center px-4 py-8 text-center ${
          ragState ? 'max-w-4xl justify-start' : 'max-w-3xl justify-center'
        }`}
      >
        <div
          className={`w-full rounded-3xl border p-6 shadow-2xl backdrop-blur-xl sm:p-10 ${
            isCosmic
              ? 'border-amber-300/20 bg-slate-950/55'
              : 'border-stone-300/80 bg-[#fdfbf7]/90'
          }`}
        >
          <p
            className={`text-xs font-semibold uppercase tracking-[0.2em] ${
              isCosmic ? 'text-amber-300/90' : 'text-amber-800'
            }`}
          >
            3-Layer Source-Grounded Heritage Archive
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-5xl">
            Puranakosh
          </h1>
          <p
            className={`mx-auto mt-3 max-w-xl text-sm sm:text-base ${
              isCosmic ? 'text-slate-300' : 'text-stone-600'
            }`}
          >
            ASI-verified archaeology, epigraphy, Vedic literature, and Sthala Puranas—strictly separated and cited.
          </p>

          <form onSubmit={(e) => void onSearch(e)} className="mt-7">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div
                className={`flex flex-1 items-center gap-2 rounded-full border px-4 py-2.5 transition focus-within:ring-2 focus-within:ring-amber-400/60 ${
                  isCosmic
                    ? 'border-amber-200/25 bg-slate-900/80 text-white'
                    : 'border-stone-400/60 bg-white text-stone-900'
                }`}
              >
                <Search className="h-4 w-4 shrink-0 text-amber-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search monuments, inscriptions, P1371 IDs, or ask a question..."
                  aria-label="Search Puranakosh"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400 sm:text-base"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-full bg-amber-500 px-4 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 sm:text-sm"
                >
                  {warping ? 'Warping…' : 'Search'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => void onAskArchive()}
                disabled={ragLoading}
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 py-3 text-xs font-semibold transition disabled:opacity-60 sm:py-2.5 sm:text-sm ${
                  isCosmic
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25'
                    : 'border-emerald-700/40 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {ragLoading ? 'Asking…' : 'Ask Archive (RAG)'}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {CHIPS.map(({ id, label, icon: Icon }) => {
                const active = chip === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setChip(id)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : isCosmic
                        ? 'border-white/15 bg-white/5 text-slate-300 hover:border-white/30'
                        : 'border-stone-300 bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
          </form>

          {statusNote && (
            <div
              className={`mt-5 rounded-2xl border px-4 py-3 text-left text-xs sm:text-sm ${
                isCosmic
                  ? 'border-amber-300/25 bg-amber-950/35 text-amber-100'
                  : 'border-amber-800/25 bg-amber-50 text-amber-950'
              }`}
            >
              {statusNote}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => setSessionRole('guest')}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 font-medium transition ${
                sessionRole === 'guest'
                  ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Continue as Explorer (No Login)
            </button>
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="opacity-75 underline-offset-4 hover:opacity-100 hover:underline"
            >
              Scholar / Contributor Sign-In
            </button>
            <Link
              href="/explore"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 opacity-85 transition hover:opacity-100 ${
                isCosmic
                  ? 'border-amber-300/25 bg-slate-900/50 text-amber-100 hover:border-amber-300/50'
                  : 'border-stone-400/50 bg-white/75 text-stone-800 hover:bg-white'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              Explore Archive (525 Sites)
            </Link>
            <Link
              href="/map"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 opacity-85 transition hover:opacity-100 ${
                isCosmic
                  ? 'border-amber-300/25 bg-slate-900/50 text-amber-100 hover:border-amber-300/50'
                  : 'border-stone-400/50 bg-white/75 text-stone-800 hover:bg-white'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Heritage Atlas
            </Link>
          </div>
        </div>

        {/* Cited Archive Passages (Citation-Locked RAG Results) */}
        {ragState && (
          <section
            aria-label="Cited Archive Passages"
            className={`mt-6 w-full rounded-3xl border p-5 text-left shadow-xl backdrop-blur-xl sm:p-7 ${
              isCosmic
                ? 'border-amber-300/20 bg-slate-950/70'
                : 'border-stone-300/80 bg-[#fdfbf7]/95'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-current/10">
              <div>
                <h2 className="text-base font-semibold sm:text-lg">
                  Cited Archive Passages
                </h2>
                <p
                  className={`mt-0.5 text-xs ${
                    isCosmic ? 'text-slate-400' : 'text-stone-600'
                  }`}
                >
                  Verbatim source-locked chunks only — zero uncited or synthesized claims.
                </p>
              </div>
              {ragState.status === 'ok' && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                      ragState.engine === 'pgvector'
                        ? isCosmic
                          ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                          : 'border-emerald-300 bg-emerald-100 text-emerald-900'
                        : isCosmic
                        ? 'border-sky-400/35 bg-sky-500/15 text-sky-200'
                        : 'border-sky-300 bg-sky-100 text-sky-900'
                    }`}
                  >
                    engine: {ragState.engine}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] ${
                      isCosmic
                        ? 'border-white/15 bg-white/5 text-slate-200'
                        : 'border-stone-300 bg-stone-100 text-stone-700'
                    }`}
                  >
                    {ragState.count} {ragState.count === 1 ? 'hit' : 'hits'}
                  </span>
                </div>
              )}
            </div>

            {ragState.status === 'loading' && (
              <div className="mt-4 space-y-3 animate-pulse">
                <div
                  className={`h-24 rounded-2xl border ${
                    isCosmic
                      ? 'border-white/10 bg-white/5'
                      : 'border-stone-200 bg-stone-100'
                  }`}
                />
                <div
                  className={`h-24 rounded-2xl border ${
                    isCosmic
                      ? 'border-white/10 bg-white/5'
                      : 'border-stone-200 bg-stone-100'
                  }`}
                />
              </div>
            )}

            {ragState.status === 'offline' && (
              <div
                className={`mt-4 rounded-2xl border p-4 text-sm ${
                  isCosmic
                    ? 'border-rose-400/30 bg-rose-950/30 text-rose-100'
                    : 'border-rose-300 bg-rose-50 text-rose-900'
                }`}
              >
                <p className="font-semibold">Archive API unreachable</p>
                <p className="mt-1 text-xs opacity-90">
                  Could not connect to{' '}
                  <code className="rounded bg-black/15 px-1 py-0.5">
                    {ragState.apiBase}
                  </code>{' '}
                  within 4s. Ensure FastAPI and PostgreSQL are running, then try again.
                </p>
              </div>
            )}

            {ragState.status === 'error' && (
              <div
                className={`mt-4 rounded-2xl border p-4 text-sm ${
                  isCosmic
                    ? 'border-rose-400/30 bg-rose-950/30 text-rose-100'
                    : 'border-rose-300 bg-rose-50 text-rose-900'
                }`}
              >
                <p className="font-semibold">RAG search error ({ragState.statusCode})</p>
                <p className="mt-1 text-xs opacity-90">{ragState.detail}</p>
              </div>
            )}

            {ragState.status === 'ok' && ragState.results.length === 0 && (
              <div
                className={`mt-4 rounded-2xl border p-4 text-sm ${
                  isCosmic
                    ? 'border-amber-300/20 bg-amber-950/25 text-amber-100'
                    : 'border-amber-300 bg-amber-50 text-amber-950'
                }`}
              >
                <p className="font-medium">No verified record indexed for that query.</p>
                <p className="mt-1 text-xs opacity-85">
                  No cited passage matched &ldquo;{ragState.query}&rdquo; in this layer. Try switching to All Sources or searching a monument name directly.
                </p>
              </div>
            )}

            {ragState.status === 'ok' && ragState.results.length > 0 && (
              <ul className="mt-4 space-y-3">
                {ragState.results.map((item) => {
                  const badge = getRagLayerBadge(item.layer_type, isCosmic);
                  return (
                    <li
                      key={item.id}
                      className={`rounded-2xl border p-4 ${
                        isCosmic
                          ? 'border-white/15 bg-slate-900/70'
                          : 'border-stone-300/80 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 font-medium ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        {item.score !== null && (
                          <span
                            className={`font-mono text-[11px] ${
                              isCosmic ? 'text-slate-400' : 'text-stone-500'
                            }`}
                          >
                            score: {item.score.toFixed(3)}
                          </span>
                        )}
                      </div>

                      <p
                        className={`mt-3 text-sm leading-relaxed ${
                          isCosmic ? 'text-slate-100' : 'text-stone-800'
                        }`}
                      >
                        {item.content_text}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                        <Link
                          href={`/sites/${encodeURIComponent(item.site.slug)}`}
                          className={`inline-flex flex-wrap items-center gap-1.5 rounded-full border px-3 py-1 font-medium transition ${
                            isCosmic
                              ? 'border-amber-300/35 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20'
                              : 'border-amber-800/30 bg-amber-50 text-amber-950 hover:bg-amber-100'
                          }`}
                        >
                          <span>{item.site.name_en}</span>
                          {item.site.asi_p1371_id && (
                            <span className="font-mono text-[11px] opacity-85">
                              ({item.site.asi_p1371_id})
                            </span>
                          )}
                          <span className="opacity-75">· {item.site.state}</span>
                        </Link>
                      </div>

                      <footer
                        className={`mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs ${
                          isCosmic
                            ? 'border-white/10 text-slate-300'
                            : 'border-stone-200 text-stone-600'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-medium">{item.citation.title}</span>
                          {' · '}
                          <span>{item.citation.author}</span>
                          {item.citation.publication_year !== null && (
                            <span> ({item.citation.publication_year})</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                              item.citation.is_public_domain
                                ? isCosmic
                                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                                  : 'border-emerald-300 bg-emerald-100 text-emerald-900'
                                : isCosmic
                                ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                                : 'border-amber-300 bg-amber-100 text-amber-950'
                            }`}
                          >
                            {item.citation.is_public_domain
                              ? 'Public Domain (Sec. 28)'
                              : 'Metadata Only (Sec. 28)'}
                          </span>
                          {isSafeHttpUrl(item.citation.source_url) && (
                            <a
                              href={item.citation.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex items-center gap-1 underline underline-offset-4 ${
                                isCosmic
                                  ? 'text-amber-300 hover:text-amber-200'
                                  : 'text-amber-800 hover:text-amber-950'
                              }`}
                            >
                              Source
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </footer>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </main>

      {/* Lightweight Scholar Login Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div
            className={`w-full max-w-md rounded-2xl border p-6 ${
              isCosmic
                ? 'border-amber-300/30 bg-slate-950 text-amber-50'
                : 'border-stone-300 bg-[#fdfbf7] text-stone-900'
            }`}
          >
            <h2 className="text-lg font-semibold">Explorer & Scholar Access</h2>
            <p className="mt-1 text-xs opacity-80">
              All encyclopedia reading and citation exports are free without sign-in. Scholar accounts are reserved for peer-reviewed submissions.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setSessionRole('guest');
                  setShowAuthModal(false);
                }}
                className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950"
              >
                Continue as Guest Explorer
              </button>
              <button
                type="button"
                onClick={() => {
                  setSessionRole('scholar');
                  setShowAuthModal(false);
                }}
                className="rounded-xl border border-amber-400/40 px-4 py-2.5 text-sm font-medium"
              >
                Preview Scholar Contributor Mode
              </button>
            </div>
          </div>
        </div>
      )}

      <footer
        className={`relative z-10 mx-auto max-w-6xl px-4 pb-6 text-center text-[11px] ${
          isCosmic ? 'text-slate-400' : 'text-stone-600'
        }`}
      >
        Independent non-profit open archive · Not an official ASI portal · Indian Copyright Act (1957) Sec. 28 compliant
      </footer>
    </div>
  );
}
