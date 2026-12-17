// User preferences, persisted to localStorage.

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { QualityLevel } from '@/types';

export type MotionPref = 'system' | 'reduce' | 'full';

export interface PrefsState {
  quality: QualityLevel;
  motion: MotionPref;
  randomPaletteOnGenerate: boolean;
  randomStyleOnGenerate: boolean;
  showTooltips: boolean;
  showOverlayInfo: boolean;
  mouseInteraction: boolean;
  defaultExport: string;
  set: <K extends keyof Omit<PrefsState, 'set' | 'reset'>>(key: K, value: PrefsState[K]) => void;
  reset: () => void;
}

const lowEnd = (() => {
  if (typeof navigator === 'undefined') return false;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return (navigator.hardwareConcurrency ?? 8) <= 4 || (mem !== undefined && mem <= 4);
})();

export const IS_LOW_END = lowEnd;

const DEFAULTS = {
  quality: (lowEnd ? 'draft' : 'standard') as QualityLevel,
  motion: 'system' as MotionPref,
  randomPaletteOnGenerate: true,
  randomStyleOnGenerate: false,
  showTooltips: true,
  showOverlayInfo: true,
  mouseInteraction: true,
  defaultExport: 'hd',
};

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      set: (key, value) => set({ [key]: value } as Partial<PrefsState>),
      reset: () => set(DEFAULTS),
    }),
    { name: 'artflow:prefs', version: 1 },
  ),
);

export function systemPrefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function isReducedMotion(pref: MotionPref): boolean {
  return pref === 'reduce' || (pref === 'system' && systemPrefersReducedMotion());
}
