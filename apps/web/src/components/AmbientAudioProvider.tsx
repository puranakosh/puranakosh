'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface AmbientAudioContextValue {
  playing: boolean;
  muted: boolean;
  error: string | null;
  togglePlay: () => Promise<void>;
  toggleMute: () => void;
}

interface OmAudioGraph {
  ctx: AudioContext;
  masterGain: GainNode;
  oscillators: OscillatorNode[];
  lfo: OscillatorNode;
}

const AmbientAudioContext = createContext<AmbientAudioContextValue | null>(null);

const STORAGE_KEY = 'puranakosh.ambient_playing';
const OM_FUNDAMENTAL_HZ = 136.1;
const TARGET_GAIN = 0.18;
const SUSPEND_DELAY_MS = 350;

function createOmAudioGraph(): OmAudioGraph | null {
  if (typeof window === 'undefined') return null;

  const AudioCtx =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }

  const ctx = new AudioCtx();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(420, ctx.currentTime);
  filter.Q.setValueAtTime(0.7, ctx.currentTime);

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0, ctx.currentTime);

  filter.connect(masterGain);
  masterGain.connect(ctx.destination);

  // Harmonic drone centered on 136.1 Hz (Om / Sa fundamental):
  // sub-octave, fundamental, pure fifth, and warm octave.
  const partials: { freq: number; type: OscillatorType; gain: number }[] = [
    { freq: OM_FUNDAMENTAL_HZ * 0.5, type: 'triangle', gain: 0.16 },
    { freq: OM_FUNDAMENTAL_HZ, type: 'sine', gain: 0.5 },
    { freq: OM_FUNDAMENTAL_HZ * 1.5, type: 'sine', gain: 0.14 },
    { freq: OM_FUNDAMENTAL_HZ * 2, type: 'sine', gain: 0.18 },
  ];

  const oscillators = partials.map(({ freq, type, gain }) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(gain, ctx.currentTime);

    osc.connect(oscGain);
    oscGain.connect(filter);
    osc.start();
    return osc;
  });

  // Slow meditative breathing modulation on the low-pass filter cutoff.
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(0.08, ctx.currentTime);
  const lfoGain = ctx.createGain();
  lfoGain.gain.setValueAtTime(75, ctx.currentTime);
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();

  return { ctx, masterGain, oscillators, lfo };
}

export function AmbientAudioProvider({ children }: { children: React.ReactNode }) {
  const graphRef = useRef<OmAudioGraph | null>(null);
  const suspendTimerRef = useRef<number | null>(null);
  const mutedRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (suspendTimerRef.current !== null) {
        window.clearTimeout(suspendTimerRef.current);
        suspendTimerRef.current = null;
      }
      const graph = graphRef.current;
      graphRef.current = null;
      if (graph) {
        for (const osc of graph.oscillators) {
          try {
            osc.stop();
          } catch {
            // Oscillator already stopped.
          }
          osc.disconnect();
        }
        try {
          graph.lfo.stop();
        } catch {
          // LFO already stopped.
        }
        graph.lfo.disconnect();
        graph.masterGain.disconnect();
        void graph.ctx.close().catch(() => {
          // Ignore close errors during teardown.
        });
      }
    };
  }, []);

  const togglePlay = useCallback(async () => {
    if (suspendTimerRef.current !== null) {
      window.clearTimeout(suspendTimerRef.current);
      suspendTimerRef.current = null;
    }

    if (playing) {
      const graph = graphRef.current;
      if (graph) {
        const now = graph.ctx.currentTime;
        graph.masterGain.gain.cancelScheduledValues(now);
        graph.masterGain.gain.setTargetAtTime(0, now, 0.08);
        suspendTimerRef.current = window.setTimeout(() => {
          suspendTimerRef.current = null;
          if (graphRef.current === graph && graph.ctx.state === 'running') {
            void graph.ctx.suspend().catch(() => {
              // Ignore suspend errors.
            });
          }
        }, SUSPEND_DELAY_MS);
      }
      setPlaying(false);
      try {
        window.localStorage.setItem(STORAGE_KEY, '0');
      } catch {
        // Ignore storage errors.
      }
      return;
    }

    try {
      setError(null);
      let graph = graphRef.current;
      if (!graph) {
        graph = createOmAudioGraph();
        if (!graph) {
          setPlaying(false);
          setError('Web Audio API is unavailable in this browser.');
          return;
        }
        graphRef.current = graph;
      }

      if (graph.ctx.state === 'suspended') {
        await graph.ctx.resume();
      }

      const now = graph.ctx.currentTime;
      const target = mutedRef.current ? 0 : TARGET_GAIN;
      graph.masterGain.gain.cancelScheduledValues(now);
      graph.masterGain.gain.setTargetAtTime(target, now, 0.12);

      setPlaying(true);
      try {
        window.localStorage.setItem(STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors.
      }
    } catch {
      setPlaying(false);
      setError('Unable to start ambient audio. Click again to retry.');
    }
  }, [playing]);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);

    const graph = graphRef.current;
    if (graph && playing) {
      const now = graph.ctx.currentTime;
      graph.masterGain.gain.cancelScheduledValues(now);
      graph.masterGain.gain.setTargetAtTime(next ? 0 : TARGET_GAIN, now, 0.06);
    }
  }, [playing]);

  return (
    <AmbientAudioContext.Provider value={{ playing, muted, error, togglePlay, toggleMute }}>
      {children}
    </AmbientAudioContext.Provider>
  );
}

export function useAmbientAudio() {
  const ctx = useContext(AmbientAudioContext);
  if (!ctx) {
    throw new Error('useAmbientAudio must be used inside AmbientAudioProvider');
  }
  return ctx;
}

export function AmbientAudioToggle() {
  const { playing, muted, error, togglePlay, toggleMute } = useAmbientAudio();
  const isOn = playing && !muted;

  const handleSwitch = () => {
    if (!playing) {
      void togglePlay();
      return;
    }
    toggleMute();
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label="Toggle meditation bell sound"
      title={error ?? (isOn ? 'Turn sound off' : 'Turn sound on')}
      onClick={handleSwitch}
      className="relative z-20 inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-amber-300/40 bg-slate-950/75 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-amber-100 backdrop-blur-md transition hover:border-amber-300/75 hover:bg-amber-400/15"
    >
      <span
        aria-hidden="true"
        className={`relative h-5 w-9 rounded-full border transition ${
          isOn
            ? 'border-amber-300 bg-amber-400/35'
            : 'border-amber-300/30 bg-white/15'
        }`}
      >
        <span
          className={`absolute top-1/2 left-0.5 h-3.5 w-3.5 -translate-y-1/2 rounded-full transition-transform ${
            isOn
              ? 'translate-x-4 bg-amber-200 shadow-[0_0_10px_rgba(253,230,138,0.75)]'
              : 'translate-x-0 bg-stone-300'
          }`}
        />
      </span>
      <span>{isOn ? 'On' : 'Off'}</span>
    </button>
  );
}
