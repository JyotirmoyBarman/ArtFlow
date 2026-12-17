// Reusable rendering utilities shared by all generators.

import type { RenderEnv, ArtSketch } from './types';
import type { ArtParams, ParamKey } from '@/types';
import { PARAM_DEFS } from './params';
import { adjustLightness, mixHex, rgba } from '@/utils/color';

export const TAU = Math.PI * 2;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Parameter value normalized to 0–1 across its slider range. */
export function norm(params: ArtParams, key: ParamKey): number {
  const def = PARAM_DEFS[key];
  return clamp01((params[key] - def.min) / (def.max - def.min));
}

/** Background fill honoring the gradient direction. */
export function paintBackground(env: RenderEnv, alpha = 1): void {
  const { ctx, w, h, settings } = env;
  const bg = env.bg;
  const dir = settings.colors.gradient;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'source-over';
  if (dir === 'none') {
    ctx.fillStyle = bg;
  } else {
    const tint = mixHex(bg, settings.colors.secondary, 0.22);
    const deep = adjustLightness(bg, -3);
    let g: CanvasGradient;
    if (dir === 'radial') {
      g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 1.6);
      g.addColorStop(0, tint);
      g.addColorStop(1, deep);
    } else {
      const [x0, y0, x1, y1] =
        dir === 'vertical' ? [0, 0, 0, h] : dir === 'horizontal' ? [0, 0, w, 0] : [0, 0, w, h];
      g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, deep);
      g.addColorStop(0.55, bg);
      g.addColorStop(1, tint);
    }
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Translucent background wash, used for motion trails. */
export function fadeBackground(env: RenderEnv, alpha: number): void {
  const { ctx, w, h } = env;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(env.bg, alpha);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function polygonPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, sides: number, rot = 0): void {
  ctx.beginPath();
  if (sides < 3 || sides > 24) {
    ctx.arc(x, y, Math.max(0, r), 0, TAU);
    return;
  }
  for (let i = 0; i <= sides; i++) {
    const a = rot + (i / sides) * TAU;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Closed smooth curve through points (quadratic midpoint smoothing). */
export function smoothClosedPath(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]): void {
  const n = pts.length;
  if (n < 3) return;
  ctx.beginPath();
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const start = mid(pts[n - 1], pts[0]);
  ctx.moveTo(start.x, start.y);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const m = mid(p, pts[(i + 1) % n]);
    ctx.quadraticCurveTo(p.x, p.y, m.x, m.y);
  }
  ctx.closePath();
}

export function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export interface PixelBuffer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  image: ImageData;
  data: Uint8ClampedArray;
  pw: number;
  ph: number;
}

/** Off-screen pixel buffer sized to the env's sampling resolution (optionally scaled and capped). */
export function pixelBuffer(env: RenderEnv, scale = 1, maxPixels = 2_400_000): PixelBuffer {
  let s = env.pixelScale * scale;
  const total = env.w * env.h * s * s;
  if (total > maxPixels) s *= Math.sqrt(maxPixels / total);
  const pw = Math.max(8, Math.round(env.w * s));
  const ph = Math.max(8, Math.round(env.h * s));
  const canvas = createCanvas(pw, ph);
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(pw, ph);
  return { canvas, ctx, image, data: image.data, pw, ph };
}

export function blitPixels(env: RenderEnv, buf: PixelBuffer, alpha = 1, op: GlobalCompositeOperation = 'source-over'): void {
  buf.ctx.putImageData(buf.image, 0, 0);
  const { ctx } = env;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = op;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(buf.canvas, 0, 0, env.w, env.h);
  ctx.restore();
}

/** Builds a sketch from a pure function of time. */
export function timeSketch(env: RenderEnv, draw: (t: number) => void): ArtSketch {
  return {
    render: () => {
      paintBackground(env);
      draw(0);
    },
    frame: (t) => {
      paintBackground(env);
      draw(t);
    },
  };
}

/** Weighted palette pick: primary most common, extras rarer. */
export function pickInk(env: RenderEnv, r = env.rng.random()): string {
  const c = env.colors;
  const weights = c.map((_, i) => (i === 0 ? 3 : i === 1 ? 2.2 : i === 2 ? 1.4 : 0.8));
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  const target = r * total;
  for (let i = 0; i < c.length; i++) {
    acc += weights[i];
    if (target <= acc) return c[i];
  }
  return c[0];
}

export function fitCount(n: number, env: RenderEnv): number {
  return env.animating ? Math.min(n, env.animParticleCap) : n;
}
