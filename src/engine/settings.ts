// Factories for creating, randomizing and validating artwork settings.

import type { ArtParams, ArtworkSettings, AspectId, GeneratorId, ParamKey } from '@/types';
import { BASE_PARAMS, PARAM_DEFS } from '@/generators/params';
import { getGenerator, usedParams, GENERATOR_MAP } from '@/generators';
import { CURATED_PALETTES, generatePalette, paletteToColorSettings } from '@/palettes';
import { Rng, randomSeed } from '@/utils/random';
import { isValidHex, normalizeHex } from '@/utils/color';

export const ASPECTS: { id: AspectId; label: string; ratio: number }[] = [
  { id: '16:9', label: 'Landscape 16:9', ratio: 16 / 9 },
  { id: '3:2', label: 'Classic 3:2', ratio: 3 / 2 },
  { id: '21:9', label: 'Cinema 21:9', ratio: 21 / 9 },
  { id: '1:1', label: 'Square 1:1', ratio: 1 },
  { id: '4:5', label: 'Portrait 4:5', ratio: 4 / 5 },
  { id: '9:16', label: 'Story 9:16', ratio: 9 / 16 },
];

export function aspectRatio(id: AspectId): number {
  return ASPECTS.find((a) => a.id === id)?.ratio ?? 16 / 9;
}

export function defaultSettings(generator: GeneratorId = 'flow', variant?: string): ArtworkSettings {
  const g = getGenerator(generator);
  return {
    version: 1,
    generator,
    variant: variant ?? g.variants[0].id,
    seed: randomSeed(),
    colors: paletteToColorSettings(CURATED_PALETTES[0]),
    params: { ...BASE_PARAMS, ...g.defaults },
    render: { glow: 25, grain: 12, vignette: 35 },
    aspect: '16:9',
  };
}

function roundTo(v: number, step: number): number {
  const r = Math.round(v / step) * step;
  return Number(r.toFixed(3));
}

/** Randomize the creative parameters relevant to the current generator (keeps seed & colours). */
export function randomizeParams(s: ArtworkSettings, rng = new Rng(Math.random() * 1e9)): ArtParams {
  const g = getGenerator(s.generator);
  const used = new Set(usedParams(s.generator, s.variant));
  const next: ArtParams = { ...s.params };
  (Object.keys(PARAM_DEFS) as ParamKey[]).forEach((key) => {
    if (!used.has(key)) return;
    const def = PARAM_DEFS[key];
    const [lo, hi] = g.ranges[key] ?? [def.min, def.max];
    next[key] = roundTo(rng.range(lo, hi), def.step);
  });
  return next;
}

export interface GenerateOptions {
  randomPalette: boolean;
  randomStyle: boolean;
}

/** A brand-new composition: new seed, fresh parameters, optionally a new palette & style. */
export function generateNew(s: ArtworkSettings, opts: GenerateOptions): ArtworkSettings {
  const rng = new Rng(Math.random() * 1e9);
  let next: ArtworkSettings = { ...s, seed: randomSeed() };
  if (opts.randomStyle) {
    const gen = rng.pick(Object.values(GENERATOR_MAP));
    next = { ...next, generator: gen.id, variant: rng.pick(gen.variants).id, params: { ...BASE_PARAMS, ...gen.defaults } };
  }
  next.params = randomizeParams(next, rng);
  if (opts.randomPalette) {
    const pal = rng.random() < 0.35 ? rng.pick(CURATED_PALETTES) : generatePalette('random', rng);
    next.colors = { ...paletteToColorSettings(pal, s.colors.gradient) };
  }
  return next;
}

/** Switch style while keeping colours, seed and canvas. */
export function switchGenerator(s: ArtworkSettings, id: GeneratorId, variant?: string): ArtworkSettings {
  const g = getGenerator(id);
  return {
    ...s,
    generator: id,
    variant: variant ?? g.variants[0].id,
    params: { ...BASE_PARAMS, ...g.defaults },
  };
}

/** Defensive parsing for settings coming from storage, URLs or PNG metadata. */
export function sanitizeSettings(raw: unknown): ArtworkSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<ArtworkSettings>;
  if (!r.generator || !(r.generator in GENERATOR_MAP)) return null;
  const base = defaultSettings(r.generator);
  const g = getGenerator(r.generator);
  const variant = g.variants.some((v) => v.id === r.variant) ? (r.variant as string) : g.variants[0].id;
  const params = { ...base.params };
  if (r.params && typeof r.params === 'object') {
    (Object.keys(PARAM_DEFS) as ParamKey[]).forEach((k) => {
      const v = (r.params as unknown as Record<string, unknown>)[k];
      const def = PARAM_DEFS[k];
      if (typeof v === 'number' && Number.isFinite(v)) params[k] = Math.min(def.max, Math.max(def.min, v));
    });
  }
  const hex = (v: unknown, fallback: string) => (typeof v === 'string' && isValidHex(v) ? normalizeHex(v) : fallback);
  const c = (r.colors ?? {}) as Partial<ArtworkSettings['colors']>;
  const colors = {
    background: hex(c.background, base.colors.background),
    primary: hex(c.primary, base.colors.primary),
    secondary: hex(c.secondary, base.colors.secondary),
    accent: hex(c.accent, base.colors.accent),
    extras: Array.isArray(c.extras) ? c.extras.filter((x) => typeof x === 'string' && isValidHex(x)).slice(0, 6).map(normalizeHex) : base.colors.extras,
    gradient: (['none', 'vertical', 'horizontal', 'diagonal', 'radial'] as const).includes(c.gradient as never) ? (c.gradient as ArtworkSettings['colors']['gradient']) : 'radial',
    paletteName: typeof c.paletteName === 'string' ? c.paletteName.slice(0, 40) : 'Custom',
  };
  const rr = (r.render ?? {}) as Partial<ArtworkSettings['render']>;
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : d);
  return {
    version: 1,
    generator: r.generator,
    variant,
    seed: typeof r.seed === 'string' && r.seed.trim() ? r.seed.slice(0, 64) : base.seed,
    colors,
    params,
    render: { glow: num(rr.glow, base.render.glow), grain: num(rr.grain, base.render.grain), vignette: num(rr.vignette, base.render.vignette) },
    aspect: ASPECTS.some((a) => a.id === r.aspect) ? (r.aspect as AspectId) : '16:9',
  };
}

export function settingsKey(s: ArtworkSettings): string {
  return JSON.stringify(s);
}
