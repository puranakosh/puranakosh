'use client';

import Link from 'next/link';
import type { ComponentType } from 'react';
import { Compass, Map as MapIcon, Moon, Sun, UserCheck, X } from 'lucide-react';

export interface OptionChipItem<T extends string> {
  id: T;
  label: string;
  icon: ComponentType<{ className?: string }>;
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
  if (!open) return null;

  const cardCls = isCosmic
    ? 'border-amber-300/25 bg-slate-950/95 text-slate-100'
    : 'border-stone-300 bg-[#fdfbf7] text-stone-900';
  const rowCls = isCosmic
    ? 'border-white/15 bg-white/5 hover:border-amber-300/40'
    : 'border-stone-300 bg-stone-100 hover:bg-stone-200';
  const navCls = isCosmic
    ? 'border-amber-300/25 bg-slate-900/80 text-amber-100 hover:border-amber-300/50'
    : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-50';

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
        className={`w-full max-w-md rounded-t-3xl border p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-left shadow-2xl sm:rounded-3xl sm:p-6 ${cardCls}`}
      >
        <div className="flex items-center justify-between border-b border-current/10 pb-3">
          <div>
            <h2 className="text-base font-semibold">Options</h2>
            <p className="text-xs opacity-70">Filters, navigation &amp; display</p>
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
