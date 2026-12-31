'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  Headphones,
  Pause,
  Play,
  Square,
} from 'lucide-react';

export interface StoryBeat {
  id: string;
  layer: 'Layer 1 · ASI & Epigraphy' | 'Layer 2 · Sthala Purana & Vedic' | 'Layer 3 · Correlation';
  title: string;
  summary: string;
  provenance: string;
}

type StoryMode = 'visual' | 'reading' | 'hearing';

interface StoryBeatStepperProps {
  siteName: string;
  latitude?: number | null;
  longitude?: number | null;
  heroImageUrl?: string | null;
  heroCaption?: string | null;
  beats: StoryBeat[];
}

export function StoryBeatStepper({
  siteName,
  latitude,
  longitude,
  heroImageUrl,
  heroCaption,
  beats,
}: StoryBeatStepperProps) {
  const [mode, setMode] = useState<StoryMode>('visual');
  const [index, setIndex] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const ttsSupported = useSyncExternalStore(
    () => () => {},
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
    () => false
  );

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopAudio = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speakBeat = useCallback(
    (beatIdx: number, speechRate: number) => {
      const runBeat = (idx: number, currentRate: number) => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
        const beat = beats[idx];
        if (!beat) {
          setSpeaking(false);
          return;
        }
        window.speechSynthesis.cancel();
        const text = `${beat.title}. ${beat.summary} Source: ${beat.provenance}.`;
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-IN';
        utter.rate = currentRate;
        utter.onend = () => {
          if (idx + 1 < beats.length) {
            setIndex(idx + 1);
            runBeat(idx + 1, currentRate);
          } else {
            setSpeaking(false);
          }
        };
        utter.onerror = () => setSpeaking(false);
        setSpeaking(true);
        window.speechSynthesis.speak(utter);
      };
      runBeat(beatIdx, speechRate);
    },
    [beats]
  );

  if (beats.length === 0) return null;

  const current = beats[index] ?? beats[0];
  const progress = ((index + 1) / beats.length) * 100;
  const osmUrl =
    latitude != null && longitude != null
      ? `https://www.openstreetmap.org/?mlat=${latitude.toFixed(6)}&mlon=${longitude.toFixed(6)}#map=15/${latitude.toFixed(6)}/${longitude.toFixed(6)}`
      : null;

  const handleModeChange = (next: StoryMode) => {
    if (next !== 'hearing') stopAudio();
    setMode(next);
  };

  const cycleRate = () => {
    const next = rate === 1 ? 1.25 : rate === 1.25 ? 0.85 : 1;
    setRate(next);
    if (speaking) speakBeat(index, next);
  };

  const modes: { id: StoryMode; label: string; icon: typeof Film }[] = [
    { id: 'visual', label: 'Visual', icon: Film },
    { id: 'reading', label: 'Reading', icon: BookOpen },
    { id: 'hearing', label: 'Hearing', icon: Headphones },
  ];

  return (
    <section
      aria-label="3-Mode Heritage Storytelling"
      className="rounded-2xl border border-amber-400/30 bg-slate-950/85 p-4 sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/80">
            3-Mode Heritage Guide
          </p>
          <h2 className="text-base font-semibold text-amber-50 sm:text-lg">{siteName}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Storytelling mode"
            className="inline-flex rounded-full border border-white/15 bg-slate-900/90 p-1"
          >
            {modes.map(({ id, label, icon: Icon }) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => handleModeChange(id)}
                  className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {osmUrl && latitude != null && longitude != null && (
            <a
              href={osmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-slate-200 hover:border-amber-300/50"
            >
              <Compass className="h-3.5 w-3.5 text-amber-300" />
              {latitude.toFixed(3)}° N, {longitude.toFixed(3)}° E
            </a>
          )}
        </div>
      </div>

      {mode === 'reading' ? (
        <div className="mt-5 space-y-3">
          {beats.map((beat, idx) => (
            <article
              key={beat.id}
              className="rounded-xl border border-white/10 bg-slate-900/70 p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 font-medium text-amber-200">
                  {beat.layer}
                </span>
                <span className="text-slate-400">#{idx + 1}</span>
              </div>
              <h3 className="mt-2.5 text-base font-semibold text-white">{beat.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{beat.summary}</p>
              <p className="mt-2.5 text-xs text-slate-400">Provenance: {beat.provenance}</p>
            </article>
          ))}
        </div>
      ) : (
        <>
          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-amber-400 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>

          {mode === 'visual' && heroImageUrl && (
            <div className="relative mt-4 aspect-[16/9] w-full overflow-hidden rounded-xl border border-white/10 bg-slate-900 sm:aspect-[21/9]">
              <img
                src={heroImageUrl}
                alt={heroCaption || siteName}
                className="h-full w-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                <span className="rounded-full bg-amber-400/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-950">
                  {current.layer}
                </span>
                <span className="rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[11px] text-slate-200 backdrop-blur-sm">
                  Scene {index + 1} / {beats.length}
                </span>
              </div>
            </div>
          )}

          {mode === 'hearing' && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/30 bg-emerald-950/35 p-3.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!ttsSupported}
                  onClick={() => (speaking ? stopAudio() : speakBeat(index, rate))}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-emerald-400 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-40"
                >
                  {speaking ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {speaking ? 'Pause Narration' : 'Play Audio Tour'}
                </button>
                {speaking && (
                  <button
                    type="button"
                    onClick={stopAudio}
                    aria-label="Stop narration"
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                  >
                    <Square className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={cycleRate}
                  className="min-h-[38px] cursor-pointer rounded-full border border-white/15 bg-white/5 px-3 py-1 font-medium text-emerald-100 hover:border-emerald-300/50"
                >
                  Speed: {rate}x
                </button>
                {!ttsSupported && (
                  <span className="text-amber-300">Audio unavailable in this browser</span>
                )}
              </div>
            </div>
          )}

          <div className="mt-4 rounded-xl border border-white/10 bg-slate-900/70 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 font-medium text-amber-200">
                {current.layer}
              </span>
              <span className="text-slate-400">
                Beat {index + 1} of {beats.length}
              </span>
            </div>
            <h3 className="mt-3 text-base font-semibold text-white sm:text-lg">{current.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">{current.summary}</p>
            <p className="mt-3 text-xs text-slate-400">Source provenance: {current.provenance}</p>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                const next = Math.max(0, index - 1);
                setIndex(next);
                if (speaking) speakBeat(next, rate);
              }}
              disabled={index === 0}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-white/15 px-3.5 py-2 text-xs font-medium text-slate-200 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            <div className="flex flex-wrap justify-center gap-1.5">
              {beats.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setIndex(i);
                    if (speaking) speakBeat(i, rate);
                  }}
                  aria-label={`Go to beat ${i + 1}`}
                  className={`h-2.5 cursor-pointer rounded-full transition-all ${
                    i === index ? 'w-6 bg-amber-400' : 'w-2.5 bg-white/25 hover:bg-white/45'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const next = Math.min(beats.length - 1, index + 1);
                setIndex(next);
                if (speaking) speakBeat(next, rate);
              }}
              disabled={index === beats.length - 1}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-white/15 px-3.5 py-2 text-xs font-medium text-slate-200 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
