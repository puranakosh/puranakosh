'use client';

import Link from 'next/link';
import { useState, type ComponentType, type FormEvent } from 'react';
import {
  Compass,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Moon,
  Search,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';

export interface OptionChipItem<T extends string> {
  id: T;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

interface NearbySiteItem {
  id: string;
  slug: string;
  name_en: string;
  state: string;
  district: string;
  distance_km: number;
}

interface OptionsSheetProps<T extends string> {
  open: boolean;
  isCosmic: boolean;
  chip: T;
  chips: OptionChipItem<T>[];
  sessionRole: 'guest' | 'scholar';
  onSelectChip: (id: T) => void;
  onToggleMode: () => void;
  onOpenAuth: () => void;
  onClose: () => void;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'https://api-staging.puranakosh.in'
).replace(/\/+$/, '');

export function OptionsSheet<T extends string>({
  open,
  isCosmic,
  chip,
  chips,
  sessionRole,
  onSelectChip,
  onToggleMode,
  onOpenAuth,
  onClose,
}: OptionsSheetProps<T>) {
  const [placeQuery, setPlaceQuery] = useState('');
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [nearbyLabel, setNearbyLabel] = useState<string | null>(null);
  const [nearbySites, setNearbySites] = useState<NearbySiteItem[]>([]);

  if (!open) return null;

  const fetchNearby = async (lat: number, lon: number, label: string) => {
    setNearbyLoading(true);
    setNearbyError(null);
    setNearbyLabel(label);
    try {
      const url = `${API_BASE}/sites/nearby?lat=${lat}&lon=${lon}&radius_km=150&limit=8`;
      let res = await fetch(url);
      if (!res.ok) throw new Error('Nearby lookup failed');
      let data = (await res.json()) as { results?: NearbySiteItem[] };
      let hits = data.results ?? [];

      if (hits.length === 0) {
        res = await fetch(`${API_BASE}/sites/nearby?lat=${lat}&lon=${lon}&radius_km=350&limit=8`);
        if (res.ok) {
          data = (await res.json()) as { results?: NearbySiteItem[] };
          hits = data.results ?? [];
        }
      }
      setNearbySites(hits);
      if (hits.length === 0) {
        setNearbyError('No indexed ASI sites found within 350 km.');
      }
    } catch {
      setNearbyError('Could not load nearby sites right now.');
      setNearbySites([]);
    } finally {
      setNearbyLoading(false);
    }
  };

  const handleNearMe = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNearbyError('GPS is unavailable in this browser. Try a PIN code or village.');
      return;
    }
    setNearbyLoading(true);
    setNearbyError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void fetchNearby(pos.coords.latitude, pos.coords.longitude, 'your location');
      },
      () => {
        setNearbyLoading(false);
        setNearbyError('Location permission denied. Enter a PIN code or village instead.');
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handlePlaceSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = placeQuery.trim();
    if (!q) return;
    setNearbyLoading(true);
    setNearbyError(null);
    try {
      const geoUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=1&q=${encodeURIComponent(q)}`;
      const res = await fetch(geoUrl, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('Geocoder unavailable');
      const items = (await res.json()) as Array<{ lat: string; lon: string; display_name?: string }>;
      if (!items.length) {
        setNearbyLoading(false);
        setNearbyError(`Could not locate "${q}" in India.`);
        setNearbySites([]);
        return;
      }
      const lat = Number.parseFloat(items[0].lat);
      const lon = Number.parseFloat(items[0].lon);
      await fetchNearby(lat, lon, q);
    } catch {
      setNearbyLoading(false);
      setNearbyError('PIN / village lookup failed. Try again.');
    }
  };

  const cardCls = isCosmic
    ? 'border-amber-300/25 bg-slate-950/95 text-slate-100'
    : 'border-stone-300 bg-[#fdfbf7] text-stone-900';
  const rowCls = isCosmic
    ? 'border-white/15 bg-white/5 hover:border-amber-300/40'
    : 'border-stone-300 bg-stone-100 hover:bg-stone-200';
  const navCls = isCosmic
    ? 'border-amber-300/25 bg-slate-900/80 text-amber-100 hover:border-amber-300/50'
    : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-50';
  const inputCls = isCosmic
    ? 'border-white/15 bg-slate-900/90 text-white placeholder:text-slate-400'
    : 'border-stone-300 bg-white text-stone-900 placeholder:text-stone-500';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Puranakosh Options"
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-left shadow-2xl sm:rounded-3xl sm:p-6 ${cardCls}`}
      >
        <div className="flex items-center justify-between border-b border-current/10 pb-3">
          <div>
            <h2 className="text-base font-semibold">Options</h2>
            <p className="text-xs opacity-70">Filters, nearby discovery &amp; display</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close options"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-current/15 hover:bg-current/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider opacity-70">
              Near Me · PIN Code / Village
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleNearMe}
                disabled={nearbyLoading}
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
              >
                {nearbyLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LocateFixed className="h-4 w-4" />
                )}
                <span>Near Me</span>
              </button>
              <form onSubmit={handlePlaceSubmit} className="flex flex-1 gap-1.5">
                <input
                  type="text"
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  placeholder="PIN (515331) or village..."
                  aria-label="PIN code or village"
                  className={`min-h-[44px] w-full rounded-xl border px-3 text-xs outline-none focus:border-amber-400 ${inputCls}`}
                />
                <button
                  type="submit"
                  disabled={nearbyLoading || !placeQuery.trim()}
                  aria-label="Find nearby sites"
                  className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl bg-amber-400 text-slate-950 transition hover:bg-amber-300 disabled:opacity-40"
                >
                  <Search className="h-4 w-4" />
                </button>
              </form>
            </div>

            {nearbyError && (
              <p className="mt-2 text-xs text-amber-300">{nearbyError}</p>
            )}

            {nearbySites.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                <p className="text-[11px] opacity-70">
                  Closest ASI monuments to {nearbyLabel}:
                </p>
                <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {nearbySites.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/sites/${s.slug}`}
                        onClick={onClose}
                        className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${rowCls}`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                          <span className="truncate font-medium">{s.name_en}</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                          {s.distance_km} km
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider opacity-70">Source Lens</p>
            <div className="grid grid-cols-2 gap-2">
              {chips.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectChip(id)}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    chip === id ? 'border-amber-400 bg-amber-400/20 text-amber-200' : rowCls
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider opacity-70">Explore</p>
            <div className="grid grid-cols-2 gap-2">
              <Link href="/explore" onClick={onClose} className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${navCls}`}>
                <Compass className="h-4 w-4 shrink-0" />
                <span>Archive (525)</span>
              </Link>
              <Link href="/map" onClick={onClose} className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${navCls}`}>
                <MapIcon className="h-4 w-4 shrink-0" />
                <span>Heritage Atlas</span>
              </Link>
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider opacity-70">Appearance &amp; Access</p>
            <div className="space-y-2">
              <button type="button" onClick={onToggleMode} className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-medium transition ${rowCls}`}>
                <span className="flex items-center gap-2">
                  {isCosmic ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  {isCosmic ? 'Switch to Parchment Mode' : 'Switch to Cosmic Mode'}
                </span>
                <span className="opacity-60">{isCosmic ? 'Cosmic' : 'Parchment'}</span>
              </button>
              <button
                type="button"
                onClick={() => { onClose(); onOpenAuth(); }}
                className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-medium transition ${rowCls}`}
              >
                <span className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4" />
                  {sessionRole === 'scholar' ? 'Scholar Account' : 'Explorer / Scholar Sign-In'}
                </span>
                <span className="opacity-60 capitalize">{sessionRole}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
