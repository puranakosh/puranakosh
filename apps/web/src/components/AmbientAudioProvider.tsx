'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

interface AmbientAudioContextValue {
  playing: boolean;
  muted: boolean;
  error: string | null;
  togglePlay: () => Promise<void>;
  toggleMute: () => void;
}

const AmbientAudioContext = createContext<AmbientAudioContextValue | null>(null);
const STORAGE_KEY = 'puranakosh.ambient_playing';
const AUDIO_SRC = '/meditation-bell.mp3';

export function AmbientAudioProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ensureAudio = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!audioRef.current) {
      const audio = new Audio(AUDIO_SRC);
      audio.loop = true;
      audio.preload = 'none';
      audio.addEventListener('play', () => setPlaying(true));
      audio.addEventListener('pause', () => setPlaying(false));
      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      audioRef.current = null;
      if (audio) {
        audio.pause();
        audio.src = '';
      }
    };
  }, []);

  const togglePlay = useCallback(async () => {
    const audio = ensureAudio();
    if (!audio) return;

    if (!audio.paused) {
      audio.pause();
      setPlaying(false);
      setError(null);
      try {
        window.localStorage.setItem(STORAGE_KEY, '0');
      } catch {
        // Ignore storage errors.
      }
      return;
    }

    try {
      audio.muted = false;
      setMuted(false);
      await audio.play();
      setPlaying(true);
      setError(null);
      try {
        window.localStorage.setItem(STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors.
      }
    } catch {
      setPlaying(false);
      setError('Tap again to enable sound');
    }
  }, [ensureAudio]);

  const toggleMute = useCallback(() => {
    const audio = ensureAudio();
    if (!audio) return;
    const nextMuted = !audio.muted;
    audio.muted = nextMuted;
    setMuted(nextMuted);
  }, [ensureAudio]);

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
