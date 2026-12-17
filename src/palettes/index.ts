// Colour palette system: harmony-based generation + a curated library.

import type { ColorPalette, ColorSettings, HarmonyMode } from '@/types';
import { Rng, uid } from '@/utils/random';
import { hslToHex, hexToHsl, clamp } from '@/utils/color';

export const HARMONY_MODES: { id: HarmonyMode; name: string; description: string }[] = [
  { id: 'random', name: 'Random', description: 'A surprise harmony every time' },
  { id: 'monochromatic', name: 'Monochrome', description: 'Shades of a single hue' },
  { id: 'complementary', name: 'Complementary', description: 'Opposite hues for contrast' },
  { id: 'analogous', name: 'Analogous', description: 'Neighbouring hues, calm and cohesive' },
  { id: 'triadic', name: 'Triadic', description: 'Three evenly spaced hues' },
  { id: 'split', name: 'Split', description: 'Split-complementary harmony' },
  { id: 'pastel', name: 'Pastel', description: 'Soft, airy, light tones' },
  { id: 'neon', name: 'Neon', description: 'Electric, saturated glow' },
  { id: 'earth', name: 'Earth', description: 'Clay, moss, sand and stone' },
];

const NAMES: Record<HarmonyMode, string[]> = {
  random: ['Wildcard', 'Serendipity', 'Chance', 'Free Spirit'],
  monochromatic: ['Mono', 'Single Tone', 'Tonal Study', 'Shade'],
  complementary: ['Opposites', 'Contrast', 'Push & Pull', 'Duality'],
  analogous: ['Harmony', 'Drift', 'Gradient Mood', 'Neighbours'],
  triadic: ['Triad', 'Trinity', 'Prism', 'Tri-Tone'],
  split: ['Split', 'Fork', 'Tangent', 'Splinter'],
  pastel: ['Sorbet', 'Cloud Candy', 'Soft Morning', 'Petal'],
  neon: ['Neon Night', 'Voltage', 'Arcade', 'Synthwave'],
  earth: ['Terra', 'Clay & Moss', 'Desert', 'Canyon'],
};

/** Generate a palette from a colour-harmony rule. Deterministic for a given rng. */
export function generatePalette(mode: HarmonyMode, rng: Rng = new Rng(Math.random() * 1e9), darkBg = true): ColorPalette {
  if (mode === 'random') {
    mode = rng.pick(HARMONY_MODES.filter((m) => m.id !== 'random')).id;
  }
  const base = rng.range(0, 360);
  let hues: number[] = [];
  let sat = [80, 80, 80, 80, 80];
  let lig = [60, 60, 60, 60, 60];
  let bg = '#07070c';

  switch (mode) {
    case 'monochromatic': {
      hues = [base, base, base, base + 8, base - 8];
      const s = rng.range(55, 90);
      sat = [s, s - 10, s + 5, s - 20, s];
      lig = [62, 45, 78, 30, 88];
      bg = hslToHex(base, 35, 5);
      break;
    }
    case 'complementary': {
      hues = [base, base + 180, base + 20, base + 160, base + 200];
      sat = [85, 80, 70, 60, 75];
      lig = [60, 58, 75, 40, 85];
      bg = hslToHex(base + 200, 30, 5);
      break;
    }
    case 'analogous': {
      const step = rng.range(18, 35);
      hues = [base, base + step, base - step, base + step * 2, base - step * 2];
      sat = [80, 75, 85, 70, 65];
      lig = [60, 55, 65, 45, 75];
      bg = hslToHex(base + step * 3, 35, 5);
      break;
    }
    case 'triadic': {
      hues = [base, base + 120, base + 240, base + 60, base + 300];
      sat = [80, 78, 82, 60, 70];
      lig = [60, 58, 62, 75, 45];
      bg = hslToHex(base + 240, 30, 6);
      break;
    }
    case 'split': {
      hues = [base, base + 150, base + 210, base + 30, base + 180];
      sat = [85, 75, 80, 60, 50];
      lig = [58, 60, 55, 75, 85];
      bg = hslToHex(base + 180, 25, 6);
      break;
    }
    case 'pastel': {
      hues = [base, base + 60, base + 140, base + 200, base + 290];
      sat = [70, 65, 60, 70, 65];
      lig = [80, 84, 78, 82, 88];
      bg = darkBg ? hslToHex(base + 220, 30, 10) : hslToHex(base, 40, 96);
      break;
    }
    case 'neon': {
      const pool = [300, 320, 190, 170, 280, 55, 130, 210];
      hues = rng.shuffle([...pool]).slice(0, 5).map((h) => h + rng.range(-10, 10));
      sat = [100, 100, 100, 95, 100];
      lig = [58, 55, 60, 52, 65];
      bg = hslToHex(hues[0] + 20, 50, 4);
      break;
    }
    case 'earth': {
      const pool = [20, 28, 35, 45, 90, 110, 15, 200];
      hues = rng.shuffle([...pool]).slice(0, 5).map((h) => h + rng.range(-6, 6));
      sat = [45, 40, 55, 30, 35];
      lig = [52, 40, 62, 70, 30];
      bg = hslToHex(30, 20, 8);
      break;
    }
    default:
      hues = [base, base + 90, base + 180, base + 270, base + 45];
  }

  const colors = hues.map((h, i) =>
    hslToHex(h + rng.range(-4, 4), clamp(sat[i] + rng.range(-6, 6), 0, 100), clamp(lig[i] + rng.range(-5, 5), 0, 100)),
  );

  return {
    id: uid(),
    name: rng.pick(NAMES[mode]),
    background: bg,
    colors,
    mode,
  };
}

/** Curated hand-tuned palettes. */
export const CURATED_PALETTES: ColorPalette[] = [
  { id: 'aurora', name: 'Aurora', background: '#05060f', colors: ['#7c3aed', '#22d3ee', '#ec4899', '#a3e635', '#f8fafc'], mode: 'curated' },
  { id: 'cosmic', name: 'Cosmic Dust', background: '#06030f', colors: ['#a855f7', '#f472b6', '#38bdf8', '#fde68a', '#6366f1'], mode: 'curated' },
  { id: 'sunset', name: 'Sunset Boulevard', background: '#140612', colors: ['#ff6b6b', '#feca57', '#ff9ff3', '#f368e0', '#ff9f43'], mode: 'curated' },
  { id: 'ocean', name: 'Deep Ocean', background: '#02111b', colors: ['#00b4d8', '#90e0ef', '#0077b6', '#caf0f8', '#48cae4'], mode: 'curated' },
  { id: 'neon-tokyo', name: 'Neon Tokyo', background: '#09001a', colors: ['#ff2a6d', '#05d9e8', '#d1f7ff', '#ff6ec7', '#7700ff'], mode: 'curated' },
  { id: 'forest', name: 'Moss & Fern', background: '#0b1410', colors: ['#84cc16', '#14b8a6', '#d9f99d', '#4d7c0f', '#fef3c7'], mode: 'curated' },
  { id: 'ember', name: 'Ember', background: '#100604', colors: ['#f97316', '#ef4444', '#fbbf24', '#fde047', '#7f1d1d'], mode: 'curated' },
  { id: 'ice', name: 'Glacier', background: '#060b14', colors: ['#e0f2fe', '#7dd3fc', '#a5b4fc', '#f0abfc', '#38bdf8'], mode: 'curated' },
  { id: 'gold', name: 'Midnight Gold', background: '#0a0906', colors: ['#fbbf24', '#f59e0b', '#fef3c7', '#d97706', '#fde68a'], mode: 'curated' },
  { id: 'candy', name: 'Candy Pop', background: '#1a0b2e', colors: ['#ff99c8', '#fcf6bd', '#d0f4de', '#a9def9', '#e4c1f9'], mode: 'curated' },
  { id: 'mono-ink', name: 'Ink & Paper', background: '#f4efe6', colors: ['#111111', '#3f3f46', '#b91c1c', '#71717a', '#1f2937'], mode: 'curated' },
  { id: 'terra', name: 'Terracotta', background: '#1b120d', colors: ['#e07a5f', '#f2cc8f', '#81b29a', '#3d405b', '#f4f1de'], mode: 'curated' },
  { id: 'vapor', name: 'Vaporwave', background: '#120024', colors: ['#ff71ce', '#01cdfe', '#05ffa1', '#b967ff', '#fffb96'], mode: 'curated' },
  { id: 'mint', name: 'Mint Noir', background: '#030807', colors: ['#2dd4bf', '#5eead4', '#99f6e4', '#0f766e', '#f0fdfa'], mode: 'curated' },
  { id: 'rose', name: 'Rose Quartz', background: '#14080d', colors: ['#fda4af', '#f9a8d4', '#fbcfe8', '#e11d48', '#fff1f2'], mode: 'curated' },
  { id: 'electric', name: 'Electric', background: '#000000', colors: ['#facc15', '#22d3ee', '#e879f9', '#ffffff', '#4ade80'], mode: 'curated' },
];

export function paletteToColorSettings(p: ColorPalette, gradient: ColorSettings['gradient'] = 'radial'): ColorSettings {
  const [primary, secondary, accent, ...extras] = p.colors;
  return {
    background: p.background,
    primary: primary ?? '#ffffff',
    secondary: secondary ?? primary ?? '#ffffff',
    accent: accent ?? secondary ?? '#ffffff',
    extras,
    gradient,
    paletteName: p.name,
  };
}

export function colorSettingsToList(c: ColorSettings): string[] {
  return [c.primary, c.secondary, c.accent, ...c.extras];
}

/** Turn a single base colour into a matching mono palette (used by the custom picker). */
export function shadesOf(hex: string): string[] {
  const { h, s } = hexToHsl(hex);
  return [hslToHex(h, s, 30), hslToHex(h, s, 45), hslToHex(h, s, 60), hslToHex(h, s, 75), hslToHex(h, s, 88)];
}
