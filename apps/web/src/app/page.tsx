'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Sparkles, BookOpen, ScrollText, Film, Sun, Moon, ShieldCheck, UserCheck } from 'lucide-react';
import { CosmicCanvas } from '@/components/CosmicCanvas';
import { AmbientAudioToggle } from '@/components/AmbientAudioProvider';

type ModeChip = 'all' | 'asi' | 'purana' | 'visual';

const DEFAULT_SITE_SLUG = 'lepakshi-veerabhadra-temple';
const WARP_PULSE_MS = 900;
const SEARCH_TIMEOUT_MS = 2500;

const LAYER_PARAM_BY_CHIP: Record<ModeChip, string> = {
  all: 'all',
  asi: 'asi',
  purana: 'purana',
  visual: 'visual',
};

interface SearchResultItem {
  slug?: unknown;
}

interface SearchResponse {
  results?: SearchResultItem[];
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
  const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000').replace(
    /\/+$/,
    ''
  );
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

  const isCosmic = mode === 'cosmic';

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
    const runId = ++searchRunIdRef.current;

    if (warpTimerRef.current !== null) {
      window.clearTimeout(warpTimerRef.current);
      warpTimerRef.current = null;
    }
    if (abortControllerRef.current !== null) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    const rawQuery = query.trim();
    const displayQuery = rawQuery || 'Lepakshi Veerabhadra Temple';
    const startedAt = performance.now();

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

  return (
    <div
      className={`relative min-h-screen overflow-hidden transition-colors duration-300 ${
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
      <main className="relative z-10 mx-auto flex min-h-[calc(100vh-140px)] max-w-3xl flex-col items-center justify-center px-4 text-center">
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
            <div
              className={`flex items-center gap-2 rounded-full border px-4 py-2.5 transition focus-within:ring-2 focus-within:ring-amber-400/60 ${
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
                placeholder="Search monuments, inscriptions, P1371 IDs, or Sthala Puranas..."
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
          </div>
        </div>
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
