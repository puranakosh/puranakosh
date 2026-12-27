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

const AmbientAudioContext = createContext<AmbientAudioContextValue | null>(null);

const AUDIO_SRC = '/audio/om-ambient.mp3';
const STORAGE_KEY = 'puranakosh.ambient_playing';

export function AmbientAudioProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const audio = new Audio(AUDIO_SRC);
    audio.loop = true;
    audio.volume = 0.25;
    audio.preload = 'none';
    audioRef.current = audio;

    const onError = () => {
      setPlaying(false);
      setError('Add public/audio/om-ambient.mp3 to enable local ambient chants.');
    };
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('error', onError);
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (playing) {
      audio.pause();
      setPlaying(false);
      try {
        window.localStorage.setItem(STORAGE_KEY, '0');
      } catch {
        // Ignore storage errors
      }
      return;
    }

    try {
      setError(null);
      await audio.play();
      setPlaying(true);
      try {
        window.localStorage.setItem(STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors
      }
    } catch {
      setPlaying(false);
      setError('Audio unavailable or blocked. Place a licensed track at public/audio/om-ambient.mp3.');
    }
  }, [playing]);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = !muted;
    audio.muted = next;
    setMuted(next);
  }, [muted]);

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

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={togglePlay}
        title={error ?? (playing ? 'Pause ambient chants' : 'Play ambient chants')}
        className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur-md transition ${
          playing
            ? 'border-amber-400/70 bg-amber-400/20 text-amber-100'
            : 'border-amber-300/30 bg-slate-900/60 text-amber-100 hover:border-amber-300/60'
        }`}
      >
        {playing ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        {playing ? 'Om On' : 'Om Audio'}
      </button>
      {playing && (
        <button
          type="button"
          onClick={toggleMute}
          className="rounded-full border border-white/15 bg-slate-900/60 px-2.5 py-1.5 text-[11px] text-amber-100 hover:border-amber-300/50"
        >
          {muted ? 'Unmute' : 'Mute'}
        </button>
      )}
    </div>
  );
}
