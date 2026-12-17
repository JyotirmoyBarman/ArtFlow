import type { ArtParams, ArtworkSettings, GeneratorMeta } from '@/types';
import type { Rng } from '@/utils/random';
import type { Noise } from '@/utils/noise';
import type { ColorRamp } from '@/utils/color';

export interface MouseState {
  x: number;
  y: number;
  active: boolean;
}

/**
 * Everything a generator needs to draw. Coordinates are logical pixels
 * (w × h); `unit` is 1/1000th of the shortest side so compositions scale
 * identically from a 300px thumbnail up to a 4K export.
 */
export interface RenderEnv {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  unit: number;
  settings: ArtworkSettings;
  params: ArtParams;
  /** primary, secondary, accent, ...extras */
  colors: string[];
  bg: string;
  /** Smooth ramp through the ink colours. */
  ramp: ColorRamp;
  /** Cyclic ramp through the ink colours. */
  cyclicRamp: ColorRamp;
  /** Ramp from background into the inks (good for density/heat maps). */
  heatRamp: ColorRamp;
  rng: Rng;
  noise: Noise;
  noiseB: Noise;
  /** Device pixels per logical pixel for per-pixel generators (sampling resolution). */
  pixelScale: number;
  /** True when producing animation frames (generators may lower costs). */
  animating: boolean;
  /** Upper bound on particle counts while animating. */
  animParticleCap: number;
  mouse: MouseState;
}

export interface ArtSketch {
  /** Draws the complete static composition. */
  render(): void;
  /** Draws an animation frame at time t (seconds, already speed-scaled). */
  frame(t: number, dt: number): void;
  /** Optional resource cleanup. */
  dispose?(): void;
}

export interface ArtGenerator extends GeneratorMeta {
  create(env: RenderEnv): ArtSketch;
  /** Optional per-variant overrides of which params are relevant. */
  usesByVariant?: Record<string, GeneratorMeta['uses']>;
}
