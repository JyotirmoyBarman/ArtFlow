// E. LIQUID ART — soft colour fields, domain-warped marble and aurora curtains.

import type { ArtGenerator, RenderEnv } from './types';
import { TAU, blitPixels, createCanvas, lerp, norm, paintBackground, pickInk, pixelBuffer, smoothClosedPath, smoothstep } from './helpers';
import { hexToRgb, rgba } from '@/utils/color';

const supportsFilter = (() => {
  try {
    const c = document.createElement('canvas').getContext('2d');
    return !!c && typeof c.filter === 'string';
  } catch {
    return false;
  }
})();

/** Draws `paint` onto a small canvas and scales it up: a cheap, universal blur. */
function softLayer(env: RenderEnv, factor: number, paint: (c: CanvasRenderingContext2D, s: number) => void, blurPx: number) {
  const s = factor;
  const c = createCanvas(env.w * s, env.h * s);
  const cx = c.getContext('2d')!;
  cx.scale(s, s);
  paint(cx, s);
  const { ctx } = env;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (supportsFilter && blurPx > 0) ctx.filter = `blur(${blurPx}px)`;
  ctx.drawImage(c, 0, 0, env.w, env.h);
  ctx.restore();
}

function blobsSketch(env: RenderEnv) {
  const { ctx, w, h, unit, params, rng, noise } = env;
  const count = Math.round(lerp(4, 16, norm(params, 'complexity')));
  const wobble = lerp(0.08, 0.7, norm(params, 'randomness'));
  const alpha = lerp(0.35, 0.95, norm(params, 'density'));
  const base = Math.min(w, h) * lerp(0.15, 0.6, params.shapeSize / 100);
  const blobs = Array.from({ length: count }, () => ({
    x: rng.range(-0.1, 1.1) * w,
    y: rng.range(-0.1, 1.1) * h,
    r: base * rng.range(0.6, 1.3),
    color: pickInk(env),
    color2: pickInk(env),
    off: rng.range(0, 100),
    freq: rng.range(0.8, 1.8),
    sheen: rng.random() < 0.45,
  }));
  const pts = 72;
  const shape = (b: (typeof blobs)[number], t: number, scaleR = 1) => {
    const out: { x: number; y: number }[] = [];
    const drift = norm(params, 'movement');
    const bx = b.x + Math.sin(t * 0.2 + b.off) * 40 * unit * drift;
    const by = b.y + Math.cos(t * 0.17 + b.off) * 40 * unit * drift;
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * TAU;
      const n = noise.noise3(Math.cos(a) * b.freq + b.off, Math.sin(a) * b.freq, t * 0.12 + b.off);
      const r = b.r * scaleR * (1 + wobble * n);
      out.push({ x: bx + Math.cos(a) * r, y: by + Math.sin(a) * r });
    }
    return { out, bx, by };
  };

  const draw = (t: number) => {
    paintBackground(env);
    softLayer(
      env,
      env.animating ? 0.15 : 0.22,
      (c) => {
        for (const b of blobs) {
          const { out, bx, by } = shape(b, t);
          const g = c.createRadialGradient(bx, by, 0, bx, by, b.r * 1.4);
          g.addColorStop(0, rgba(b.color, alpha));
          g.addColorStop(0.6, rgba(b.color2, alpha * 0.7));
          g.addColorStop(1, rgba(b.color2, 0));
          c.fillStyle = g;
          smoothClosedPath(c, out);
          c.fill();
        }
      },
      26 * unit,
    );
    // crisp iridescent ripples on top
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.lineWidth = params.lineWidth * unit;
    const rings = Math.round(lerp(3, 16, norm(params, 'detail')));
    for (const b of blobs) {
      if (!b.sheen) continue;
      for (let k = 0; k < rings; k++) {
        const { out } = shape(b, t + k * 0.08, 1 - k * (0.5 / rings));
        ctx.strokeStyle = rgba(k % 2 ? b.color2 : '#ffffff', 0.05 + 0.12 * (1 - k / rings));
        smoothClosedPath(ctx, out);
        ctx.stroke();
      }
    }
    ctx.restore();
  };
  return { render: () => draw(0), frame: (t: number) => draw(t) };
}

function marbleSketch(env: RenderEnv) {
  const { params, unit, noise } = env;
  const octaves = 2 + Math.round(norm(params, 'detail') * 3);
  const freq = lerp(0.35, 2, norm(params, 'complexity'));
  const warp = lerp(0.6, 3.6, norm(params, 'randomness'));
  const cycles = 0.6 + params.repetition * 0.18;
  const depth = lerp(0.2, 1, norm(params, 'density'));
  const bg = hexToRgb(env.bg);
  const draw = (t: number) => {
    const buf = pixelBuffer(env, env.animating ? 0.28 : 0.55, 1_400_000);
    const { pw, ph, data } = buf;
    const lut = env.cyclicRamp.lut;
    const sx = (env.w / pw) / (1000 * unit);
    const tz = t * 0.05;
    for (let y = 0; y < ph; y++) {
      for (let x = 0; x < pw; x++) {
        const px = x * sx * freq;
        const py = y * sx * freq;
        const q1 = noise.fbm2(px + tz, py, octaves);
        const q2 = noise.fbm2(px + 5.2, py + 1.3 - tz, octaves);
        const r1 = noise.fbm2(px + warp * q1 + 1.7, py + warp * q2 + 9.2, octaves);
        const r2 = noise.fbm2(px + warp * q1 + 8.3, py + warp * q2 + 2.8, octaves);
        const v = noise.fbm2(px + warp * r1, py + warp * r2, octaves);
        const tt = (v + 1) * 0.5 * cycles + q1 * 0.3;
        const li = env.cyclicRamp.wrapIndex(tt);
        const shade = smoothstep(0, 1, 0.25 + Math.abs(r1) * 1.6) * depth + (1 - depth) * 0.75;
        const o = (y * pw + x) * 4;
        data[o] = bg.r + (lut[li] - bg.r) * shade;
        data[o + 1] = bg.g + (lut[li + 1] - bg.g) * shade;
        data[o + 2] = bg.b + (lut[li + 2] - bg.b) * shade;
        data[o + 3] = 255;
      }
    }
    blitPixels(env, buf);
  };
  return { render: () => draw(0), frame: (t: number) => draw(t) };
}

function auroraSketch(env: RenderEnv) {
  const { ctx, w, h, unit, params, rng, noise } = env;
  const bands = Math.max(3, Math.round(params.shapeCount / 8));
  const amp = h * lerp(0.05, 0.3, norm(params, 'randomness'));
  const freq = lerp(0.5, 3.5, norm(params, 'complexity'));
  const height = h * lerp(0.1, 0.45, params.shapeSize / 100);
  const alpha = lerp(0.05, 0.16, norm(params, 'density'));
  const scale = 1 / (1000 * unit);
  const B = Array.from({ length: bands }, (_, i) => ({
    y: h * lerp(0.2, 0.7, rng.random()),
    color: env.ramp.css(i / Math.max(1, bands - 1), 1),
    hex: env.ramp.hex(i / Math.max(1, bands - 1)),
    off: rng.range(0, 50),
  }));
  const stars = Array.from({ length: 260 }, () => ({ x: rng.range(0, w), y: rng.range(0, h), r: rng.range(0.4, 1.4) * unit, a: rng.random() }));
  const rays = Array.from({ length: Math.round(lerp(30, 220, norm(params, 'detail'))) }, () => ({ x: rng.range(0, w), b: rng.int(0, bands - 1), l: rng.range(0.4, 1) }));
  const steps = 120;
  const curve = (b: (typeof B)[number], t: number) => {
    const ys: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * w;
      ys.push(b.y + noise.noise3(x * scale * freq * 0.5, b.off, t * 0.08) * amp + Math.sin(x * scale * freq * 2 + b.off + t * 0.3) * amp * 0.2);
    }
    return ys;
  };
  const draw = (t: number) => {
    paintBackground(env);
    ctx.save();
    for (const s of stars) {
      ctx.fillStyle = rgba('#ffffff', 0.15 + 0.5 * s.a * (0.7 + 0.3 * Math.sin(t * 1.5 + s.a * 20)));
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.restore();
    softLayer(
      env,
      env.animating ? 0.25 : 0.4,
      (c) => {
        c.globalCompositeOperation = 'lighter';
        c.lineWidth = 4 * unit;
        const layers = env.animating ? 18 : 34;
        for (const b of B) {
          const ys = curve(b, t);
          for (let k = 0; k < layers; k++) {
            const off = (k / layers) * height;
            c.strokeStyle = rgba(b.hex, alpha * Math.pow(1 - k / layers, 1.4) * 2.2);
            c.beginPath();
            for (let i = 0; i <= steps; i++) {
              const x = (i / steps) * w;
              if (i === 0) c.moveTo(x, ys[i] - off);
              else c.lineTo(x, ys[i] - off);
            }
            c.stroke();
          }
        }
      },
      6 * unit,
    );
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = params.lineWidth * unit;
    for (const r of rays) {
      const b = B[r.b];
      const y0 = b.y + noise.noise3((r.x * scale * freq) * 0.5, b.off, t * 0.08) * amp + Math.sin(r.x * scale * freq * 2 + b.off + t * 0.3) * amp * 0.2;
      const g = ctx.createLinearGradient(0, y0, 0, y0 - height * r.l);
      g.addColorStop(0, rgba(b.hex, 0.16));
      g.addColorStop(1, rgba(b.hex, 0));
      ctx.strokeStyle = g;
      ctx.beginPath();
      ctx.moveTo(r.x, y0);
      ctx.lineTo(r.x, y0 - height * r.l);
      ctx.stroke();
    }
    ctx.restore();
  };
  return { render: () => draw(0), frame: (t: number) => draw(t) };
}

export const liquid: ArtGenerator = {
  id: 'liquid',
  name: 'Liquid Art',
  short: 'Liquid',
  description: 'Molten gradients, marbled ink and luminous colour fields that melt into each other.',
  category: 'Organic',
  icon: 'Droplets',
  animated: true,
  motion: 'Colour fields slowly melt and morph',
  variants: [
    { id: 'blobs', name: 'Lava Blobs', description: 'Soft morphing colour blobs' },
    { id: 'marble', name: 'Marble Ink', description: 'Domain-warped liquid marble' },
    { id: 'aurora', name: 'Aurora', description: 'Glowing curtains of light' },
  ],
  uses: ['shapeSize', 'complexity', 'randomness', 'density', 'detail', 'lineWidth', 'movement'],
  usesByVariant: {
    marble: ['complexity', 'randomness', 'density', 'detail', 'repetition'],
    aurora: ['shapeCount', 'shapeSize', 'complexity', 'randomness', 'density', 'detail', 'lineWidth'],
  },
  defaults: { shapeSize: 55, complexity: 45, randomness: 45, density: 70, detail: 50, lineWidth: 1, movement: 50, repetition: 4, shapeCount: 48 },
  ranges: { shapeSize: [35, 85], complexity: [15, 80], randomness: [20, 85], density: [45, 95], detail: [20, 80], lineWidth: [0.5, 2], repetition: [2, 9], shapeCount: [24, 100] },

  create(env) {
    switch (env.settings.variant) {
      case 'marble':
        return marbleSketch(env);
      case 'aurora':
        return auroraSketch(env);
      default:
        return blobsSketch(env);
    }
  },
};
