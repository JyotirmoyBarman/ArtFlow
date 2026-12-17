// The ArtFlow rendering engine. Generators draw into an off-screen "layer"
// canvas; the engine composites that layer onto a target and applies
// post-processing (bloom, vignette, grain). Keeping the layer separate means
// animated trail effects never accumulate post-FX.

import type { ArtworkSettings } from '@/types';
import type { ArtSketch, MouseState, RenderEnv } from '@/generators/types';
import { getGenerator } from '@/generators';
import { createCanvas } from '@/generators/helpers';
import { colorSettingsToList } from '@/palettes';
import { ColorRamp } from '@/utils/color';
import { Noise } from '@/utils/noise';
import { Rng, hashString } from '@/utils/random';

export interface RendererOptions {
  /** Logical size. */
  width: number;
  height: number;
  /** Device pixels per logical pixel for the layer. */
  density: number;
  /** Device pixels per logical pixel used by per-pixel generators (sampling resolution). */
  pixelScale: number;
  animating?: boolean;
  animParticleCap?: number;
}

export class ArtRenderer {
  readonly layer: HTMLCanvasElement;
  readonly env: RenderEnv;
  private sketch: ArtSketch;
  readonly mouse: MouseState = { x: 0, y: 0, active: false };

  constructor(readonly settings: ArtworkSettings, readonly opts: RendererOptions) {
    const { width, height, density } = opts;
    this.layer = createCanvas(width * density, height * density);
    const ctx = this.layer.getContext('2d')!;
    ctx.setTransform(density, 0, 0, density, 0, 0);
    const colors = colorSettingsToList(settings.colors);
    const seedNum = hashString(settings.seed);
    this.env = {
      ctx,
      w: width,
      h: height,
      unit: Math.min(width, height) / 720,
      settings,
      params: settings.params,
      colors,
      bg: settings.colors.background,
      ramp: new ColorRamp(colors),
      cyclicRamp: new ColorRamp(colors, 1024, true),
      heatRamp: new ColorRamp([settings.colors.background, ...colors]),
      rng: new Rng(seedNum),
      noise: new Noise(seedNum ^ 0x9e3779b9),
      noiseB: new Noise(seedNum ^ 0x85ebca6b),
      pixelScale: opts.pixelScale,
      animating: !!opts.animating,
      animParticleCap: opts.animParticleCap ?? 2500,
      mouse: this.mouse,
    };
    this.sketch = getGenerator(settings.generator).create(this.env);
  }

  renderStatic(): void {
    this.sketch.render();
  }

  frame(t: number, dt: number): void {
    this.sketch.frame(t, dt);
  }

  /** Draw layer + post-processing onto a target context at physical size W×H. */
  compositeTo(target: CanvasRenderingContext2D, W: number, H: number, fxScale = 1): void {
    target.save();
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.globalCompositeOperation = 'source-over';
    target.globalAlpha = 1;
    target.imageSmoothingEnabled = true;
    target.imageSmoothingQuality = 'high';
    target.drawImage(this.layer, 0, 0, W, H);
    applyPostFx(target, W, H, this.settings, fxScale);
    target.restore();
  }

  dispose(): void {
    this.sketch.dispose?.();
    this.layer.width = 0;
    this.layer.height = 0;
  }
}

const grainCache = new Map<string, HTMLCanvasElement>();

function grainTile(seed: string): HTMLCanvasElement {
  const key = seed;
  const hit = grainCache.get(key);
  if (hit) return hit;
  const size = 160;
  const c = createCanvas(size, size);
  const cx = c.getContext('2d')!;
  const img = cx.createImageData(size, size);
  const rng = new Rng('grain:' + seed);
  for (let i = 0; i < size * size; i++) {
    const v = (rng.random() * 255) | 0;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  if (grainCache.size > 8) grainCache.clear();
  grainCache.set(key, c);
  return c;
}

let bloomA: HTMLCanvasElement | null = null;
let bloomB: HTMLCanvasElement | null = null;

export function applyPostFx(ctx: CanvasRenderingContext2D, W: number, H: number, s: ArtworkSettings, fxScale = 1): void {
  const { glow, vignette, grain } = s.render;
  const minSide = Math.min(W, H);

  if (glow > 0) {
    // Two-stage downsample bloom: cheap and works in every browser.
    const w1 = Math.max(2, Math.round(W / 6));
    const h1 = Math.max(2, Math.round(H / 6));
    const w2 = Math.max(2, Math.round(W / 24));
    const h2 = Math.max(2, Math.round(H / 24));
    bloomA = bloomA ?? document.createElement('canvas');
    bloomB = bloomB ?? document.createElement('canvas');
    if (bloomA.width !== w1 || bloomA.height !== h1) {
      bloomA.width = w1;
      bloomA.height = h1;
    }
    if (bloomB.width !== w2 || bloomB.height !== h2) {
      bloomB.width = w2;
      bloomB.height = h2;
    }
    const a = bloomA.getContext('2d')!;
    const b = bloomB.getContext('2d')!;
    a.imageSmoothingEnabled = true;
    b.imageSmoothingEnabled = true;
    a.clearRect(0, 0, w1, h1);
    a.drawImage(ctx.canvas, 0, 0, W, H, 0, 0, w1, h1);
    b.clearRect(0, 0, w2, h2);
    b.drawImage(bloomA, 0, 0, w2, h2);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = (glow / 100) * 0.55;
    ctx.drawImage(bloomA, 0, 0, W, H);
    ctx.globalAlpha = (glow / 100) * 0.5;
    ctx.drawImage(bloomB, 0, 0, W, H);
    ctx.restore();
  }

  if (vignette > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, minSide * 0.25, W / 2, H / 2, Math.hypot(W, H) / 2);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${(vignette / 100) * 0.75})`);
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  if (grain > 0) {
    const tile = grainTile(s.seed);
    const pattern = ctx.createPattern(tile, 'repeat');
    if (pattern) {
      const k = Math.max(0.5, (minSide / 1000) * fxScale);
      pattern.setTransform(new DOMMatrix().scale(k, k));
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = (grain / 100) * 0.35;
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }
}

/**
 * Render a complete artwork to a new canvas at an exact pixel size —
 * used for exports and thumbnails. Output contains only the artwork.
 */
export function renderToCanvas(settings: ArtworkSettings, width: number, height: number, pixelScale = 1): HTMLCanvasElement {
  const r = new ArtRenderer(settings, { width, height, density: 1, pixelScale });
  r.renderStatic();
  const out = createCanvas(width, height);
  const ctx = out.getContext('2d')!;
  r.compositeTo(ctx, width, height);
  r.dispose();
  return out;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png', q?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), type, q);
  });
}
