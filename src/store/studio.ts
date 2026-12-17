// The studio store: current artwork, undo/redo history, animation and UI state.

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ArtParams, ArtworkSettings, AspectId, ColorPalette, ColorSettings, GeneratorId, HarmonyMode, ParamKey, RecentArtwork, RenderSettings } from '@/types';
import { defaultSettings, generateNew, randomizeParams, sanitizeSettings, switchGenerator } from '@/engine/settings';
import { generatePalette, paletteToColorSettings } from '@/palettes';
import { PRESETS } from '@/presets';
import { suggestName } from '@/utils/names';
import { Rng, randomSeed, uid } from '@/utils/random';
import { usePrefs } from './prefs';
import { trackEvent } from '@/analytics/tracker';

interface Snapshot {
  settings: ArtworkSettings;
  name: string;
}

export interface AnimState {
  enabled: boolean;
  playing: boolean;
  speed: number;
}

export interface UiState {
  leftOpen: boolean;
  rightOpen: boolean;
  exportOpen: boolean;
  shortcutsOpen: boolean;
  fullscreen: boolean;
}

interface StudioState {
  settings: ArtworkSettings;
  name: string;
  nameIsCustom: boolean;
  past: Snapshot[];
  future: Snapshot[];
  baseline: ArtworkSettings;
  lastGroup: string | null;
  lastGroupAt: number;
  rendering: boolean;
  lastRenderMs: number;
  interacting: boolean;
  renderNonce: number;
  anim: AnimState;
  ui: UiState;
  savedId: string | null;
  recents: RecentArtwork[];

  apply: (next: ArtworkSettings, group?: string | null) => void;
  setParam: (key: ParamKey, value: number) => void;
  setColor: (key: keyof Omit<ColorSettings, 'extras' | 'gradient' | 'paletteName'>, value: string) => void;
  setExtraColor: (index: number, value: string) => void;
  setGradient: (g: ColorSettings['gradient']) => void;
  applyPalette: (p: ColorPalette) => void;
  harmonyPalette: (mode: HarmonyMode) => void;
  setRender: (key: keyof RenderSettings, value: number) => void;
  setGenerator: (id: GeneratorId, variant?: string) => void;
  setVariant: (variant: string) => void;
  setAspect: (aspect: AspectId) => void;
  setSeed: (seed: string) => void;
  newSeed: () => void;
  generate: () => void;
  randomize: () => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
  loadSettings: (s: ArtworkSettings, opts?: { name?: string; savedId?: string | null }) => void;
  setName: (name: string) => void;
  suggestNewName: () => void;
  setAnim: (patch: Partial<AnimState>) => void;
  setUi: (patch: Partial<UiState>) => void;
  setRendering: (rendering: boolean, ms?: number) => void;
  setInteracting: (v: boolean) => void;
  setSavedId: (id: string | null) => void;
  rerender: () => void;
  clearRecents: () => void;
}

const HISTORY_LIMIT = 120;
const GROUP_WINDOW = 900;

const initial = PRESETS[0].settings;
const initialName = PRESETS[0].name;

let nameSalt = 0;

export const useStudio = create<StudioState>()(
  persist(
    (set, get) => ({
      settings: initial,
      name: initialName,
      nameIsCustom: false,
      past: [],
      future: [],
      baseline: initial,
      lastGroup: null,
      lastGroupAt: 0,
      rendering: false,
      lastRenderMs: 0,
      interacting: false,
      renderNonce: 0,
      anim: { enabled: false, playing: true, speed: 1 },
      ui: { leftOpen: true, rightOpen: true, exportOpen: false, shortcutsOpen: false, fullscreen: false },
      savedId: null,
      recents: [],

      apply: (next, group = null) => {
        const st = get();
        const now = Date.now();
        const coalesce = group !== null && st.lastGroup === group && now - st.lastGroupAt < GROUP_WINDOW;
        const identityChanged = next.seed !== st.settings.seed || next.generator !== st.settings.generator;
        const name = !st.nameIsCustom && identityChanged ? suggestName(next.seed, next.generator) : st.name;
        set({
          settings: next,
          name,
          past: coalesce ? st.past : [...st.past.slice(-HISTORY_LIMIT + 1), { settings: st.settings, name: st.name }],
          future: [],
          lastGroup: group,
          lastGroupAt: now,
        });
      },

      setParam: (key, value) => {
        const s = get().settings;
        if (s.params[key] === value) return;
        const params: ArtParams = { ...s.params, [key]: value };
        get().apply({ ...s, params }, `param:${key}`);
      },
      setColor: (key, value) => {
        const s = get().settings;
        get().apply({ ...s, colors: { ...s.colors, [key]: value, paletteName: 'Custom' } }, `color:${key}`);
      },
      setExtraColor: (index, value) => {
        const s = get().settings;
        const extras = [...s.colors.extras];
        extras[index] = value;
        get().apply({ ...s, colors: { ...s.colors, extras, paletteName: 'Custom' } }, `extra:${index}`);
      },
      setGradient: (g) => {
        const s = get().settings;
        get().apply({ ...s, colors: { ...s.colors, gradient: g } });
      },
      applyPalette: (p) => {
        const s = get().settings;
        get().apply({ ...s, colors: paletteToColorSettings(p, s.colors.gradient) });
      },
      harmonyPalette: (mode) => {
        const s = get().settings;
        const p = generatePalette(mode, new Rng(Math.random() * 1e9));
        get().apply({ ...s, colors: paletteToColorSettings(p, s.colors.gradient) });
      },
      setRender: (key, value) => {
        const s = get().settings;
        get().apply({ ...s, render: { ...s.render, [key]: value } }, `render:${key}`);
      },
      setGenerator: (id, variant) => {
        const s = get().settings;
        if (s.generator === id && (!variant || variant === s.variant)) return;
        const next = switchGenerator(s, id, variant);
        get().apply(next);
        set({ baseline: next });
      },
      setVariant: (variant) => {
        const s = get().settings;
        if (s.variant === variant) return;
        get().apply({ ...s, variant });
      },
      setAspect: (aspect) => {
        const s = get().settings;
        if (s.aspect === aspect) return;
        get().apply({ ...s, aspect });
      },
      setSeed: (seed) => {
        const s = get().settings;
        const clean = seed.trim().slice(0, 64);
        if (!clean || clean === s.seed) return;
        get().apply({ ...s, seed: clean });
      },
      newSeed: () => {
        const s = get().settings;
        get().apply({ ...s, seed: randomSeed() });
      },
      generate: () => {
        trackEvent('generate');
        const prefs = usePrefs.getState();
        const next = generateNew(get().settings, {
          randomPalette: prefs.randomPaletteOnGenerate,
          randomStyle: prefs.randomStyleOnGenerate,
        });
        set({ nameIsCustom: false, savedId: null });
        get().apply(next);
        set({ baseline: next });
        const st = get();
        const recent: RecentArtwork = { id: uid(), name: st.name, settings: next, createdAt: Date.now() };
        set({ recents: [recent, ...st.recents].slice(0, 12) });
      },
      randomize: () => {
        trackEvent('randomize');
        const s = get().settings;
        get().apply({ ...s, params: randomizeParams(s) });
      },
      undo: () => {
        const st = get();
        const prev = st.past[st.past.length - 1];
        if (!prev) return;
        set({
          settings: prev.settings,
          name: prev.name,
          past: st.past.slice(0, -1),
          future: [{ settings: st.settings, name: st.name }, ...st.future],
          lastGroup: null,
        });
      },
      redo: () => {
        const st = get();
        const next = st.future[0];
        if (!next) return;
        set({
          settings: next.settings,
          name: next.name,
          past: [...st.past, { settings: st.settings, name: st.name }],
          future: st.future.slice(1),
          lastGroup: null,
        });
      },
      reset: () => {
        const st = get();
        const base = { ...st.baseline, seed: st.settings.seed };
        get().apply(base);
      },
      loadSettings: (s, opts = {}) => {
        const clean = sanitizeSettings(s) ?? defaultSettings();
        set({ nameIsCustom: !!opts.name, savedId: opts.savedId ?? null });
        get().apply(clean);
        set({ baseline: clean, ...(opts.name ? { name: opts.name } : {}) });
      },
      setName: (name) => set({ name: name.slice(0, 80), nameIsCustom: true }),
      suggestNewName: () => {
        const s = get().settings;
        nameSalt++;
        set({ name: suggestName(s.seed, s.generator, nameSalt), nameIsCustom: true });
      },
      setAnim: (patch) => set({ anim: { ...get().anim, ...patch } }),
      setUi: (patch) => set({ ui: { ...get().ui, ...patch } }),
      setRendering: (rendering, ms) => set(ms === undefined ? { rendering } : { rendering, lastRenderMs: ms }),
      setInteracting: (v) => set({ interacting: v }),
      setSavedId: (id) => set({ savedId: id }),
      rerender: () => set({ renderNonce: get().renderNonce + 1 }),
      clearRecents: () => set({ recents: [] }),
    }),
    {
      name: 'artflow:studio',
      version: 1,
      partialize: (s) => ({
        settings: s.settings,
        name: s.name,
        nameIsCustom: s.nameIsCustom,
        baseline: s.baseline,
        anim: s.anim,
        recents: s.recents,
        savedId: s.savedId,
        ui: { leftOpen: s.ui.leftOpen, rightOpen: s.ui.rightOpen },
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<StudioState>;
        const settings = sanitizeSettings(p.settings) ?? current.settings;
        const baseline = sanitizeSettings(p.baseline) ?? settings;
        const recents = Array.isArray(p.recents)
          ? p.recents
              .map((r) => ({ ...r, settings: sanitizeSettings(r.settings) }))
              .filter((r): r is RecentArtwork => !!r.settings)
          : [];
        return {
          ...current,
          settings,
          baseline,
          recents,
          name: typeof p.name === 'string' ? p.name : current.name,
          nameIsCustom: !!p.nameIsCustom,
          savedId: typeof p.savedId === 'string' ? p.savedId : null,
          anim: { ...current.anim, ...(p.anim ?? {}) },
          ui: { ...current.ui, ...((p.ui as Partial<UiState>) ?? {}) },
        };
      },
    },
  ),
);

export const canUndo = (s: StudioState) => s.past.length > 0;
export const canRedo = (s: StudioState) => s.future.length > 0;
