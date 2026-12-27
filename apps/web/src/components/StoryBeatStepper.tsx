'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, Layers } from 'lucide-react';

export interface StoryBeat {
  id: string;
  layer: 'Layer 1 · ASI & Epigraphy' | 'Layer 2 · Sthala Purana & Vedic' | 'Layer 3 · Correlation';
  title: string;
  summary: string;
  provenance: string;
}

interface StoryBeatStepperProps {
  siteName: string;
  latitude?: number | null;
  longitude?: number | null;
  beats: StoryBeat[];
}

export function StoryBeatStepper({
  siteName,
  latitude,
  longitude,
  beats,
}: StoryBeatStepperProps) {
  const [index, setIndex] = useState(0);

  if (beats.length === 0) {
    return null;
  }

  const current = beats[index] ?? beats[0];
  const progress = ((index + 1) / beats.length) * 100;

  return (
    <section className="rounded-2xl border border-amber-400/30 bg-slate-950/80 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-amber-300" />
          <h2 className="text-base font-semibold text-amber-50">
            Visual Story Mode · {siteName}
          </h2>
        </div>
        {latitude != null && longitude != null && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-slate-200">
            <Compass className="h-3.5 w-3.5 text-amber-300" />
            {latitude.toFixed(4)}° N, {longitude.toFixed(4)}° E
          </span>
        )}
      </div>

      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full bg-amber-400 transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mt-5 rounded-xl border border-white/10 bg-slate-900/70 p-5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 font-medium text-amber-200">
            {current.layer}
          </span>
          <span className="text-slate-400">
            Beat {index + 1} of {beats.length}
          </span>
        </div>
        <h3 className="mt-3 text-lg font-semibold text-white">{current.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-200">{current.summary}</p>
        <p className="mt-3 text-xs text-slate-400">Source provenance: {current.provenance}</p>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
          className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>
        <div className="flex gap-1.5">
          {beats.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Go to beat ${i + 1}`}
              className={`h-2.5 rounded-full transition-all ${
                i === index ? 'w-6 bg-amber-400' : 'w-2.5 bg-white/25 hover:bg-white/45'
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setIndex((i) => Math.min(beats.length - 1, i + 1))}
          disabled={index === beats.length - 1}
          className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
