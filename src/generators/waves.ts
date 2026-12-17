// G. WAVE ART — ridgelines, interference fields, warped meshes and twisted ribbons.

import type { ArtGenerator, RenderEnv } from './types';
import { TAU, blitPixels, lerp, norm, paintBackground, pixelBuffer } from './helpers';
import { hexToRgb, rgba } from '@/utils/color';

interface Comp { f: number; a: number; p: number; s: number }

function components(env: RenderEnv, n: number): Comp[] {
  const r = env.rng.fork('waves');
  return Array.from({ length: n }, (_, i) => ({
    f: r.range(1, 6) * (1 + i * 0.6),
    a: r.range(0.4, 1) / (1 + i * 0.5),
    p: r.range(0, TAU),
    s: r.range(0.3, 1.2) * r.sign(),
  }));
}

function layersSketch(env: RenderEnv) {
  const { ctx, w, h, unit, params, noise } = env;
  const lines = Math.max(6, Math.round(lerp(10, 110, (params.shapeCount - 3) / 297)));
  const comps = components(env, 1 + Math.round(norm(params, 'complexity') * 5));
  const amp = h * lerp(0.02, 0.22, params.shapeSize / 100);
  const rnd = norm(params, 'randomness');
  const margin = h * lerp(0.05, 0.25, norm(params, 'spacing'));
  const steps = Math.round(lerp(80, 400, norm(params, 'detail')));
  const lw = params.lineWidth * unit * 1.3;
  const fill = norm(params, 'density');
  const scale = 1 / (1000 * unit);
  const draw = (t: number) => {
    ctx.save();
    ctx.lineJoin = 'round';
    for (let i = 0; i < lines; i++) {
      const k = i / (lines - 1);
      const base = margin + k * (h - margin * 2);
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = u * w;
        const env1 = Math.pow(Math.sin(u * Math.PI), 2);
        let y = 0;
        for (const c of comps) y += Math.sin(u * c.f * TAU + c.p + k * 2.2 + t * c.s) * c.a;
        y += noise.noise3(x * scale * 3, k * 4, t * 0.15) * rnd * 1.5;
        const yy = base - Math.abs(y) * amp * (0.35 + env1);
        if (s === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      // occlude lines behind (ridgeline effect)
      ctx.lineTo(w, h + 10);
      ctx.lineTo(0, h + 10);
      ctx.closePath();
      ctx.fillStyle = rgba(env.bg, 0.35 + fill * 0.65);
      ctx.fill();
      ctx.strokeStyle = env.ramp.css(k, 1);
      ctx.lineWidth = lw;
      ctx.stroke();
    }
    ctx.restore();
  };
  return draw;
}

function interferenceSketch(env: RenderEnv) {
  const { params, rng } = env;
  const r = rng.fork('sources');
  const n = 2 + Math.round(norm(params, 'complexity') * 5);
  const src = Array.from({ length: n }, () => ({ x: r.range(0.1, 0.9), y: r.range(0.1, 0.9), ph: r.range(0, TAU), k: r.range(0.8, 1.2) }));
  const freq = lerp(20, 160, (params.repetition - 1) / 23);
  const sharp = lerp(0.4, 3, norm(params, 'density'));
  const bg = hexToRgb(env.bg);
  return (t: number) => {
    const buf = pixelBuffer(env, env.animating ? 0.4 : 0.85, 2_000_000);
    const { pw, ph, data } = buf;
    const lut = env.ramp.lut;
    const minD = Math.min(pw, ph);
    const drift = norm(params, 'movement');
    const pos = src.map((s, i) => ({ x: (s.x + Math.sin(t * 0.2 + i) * 0.05 * drift) * pw, y: (s.y + Math.cos(t * 0.17 + i * 2) * 0.05 * drift) * ph, ph: s.ph, k: s.k }));
    for (let y = 0; y < ph; y++) {
      for (let x = 0; x < pw; x++) {
        let v = 0;
        for (const s of pos) {
          const d = Math.hypot(x - s.x, y - s.y) / minD;
          v += Math.sin(d * freq * s.k - t * 2 + s.ph);
        }
        v /= n;
        const tt = (v + 1) / 2;
        const shade = Math.pow(Math.abs(v), 1 / sharp);
        const li = env.ramp.index(tt);
        const o = (y * pw + x) * 4;
        data[o] = bg.r + (lut[li] - bg.r) * shade;
        data[o + 1] = bg.g + (lut[li + 1] - bg.g) * shade;
        data[o + 2] = bg.b + (lut[li + 2] - bg.b) * shade;
        data[o + 3] = 255;
      }
    }
    blitPixels(env, buf);
  };
}

function meshSketch(env: RenderEnv) {
  const { ctx, w, h, unit, params } = env;
  const n = Math.max(4, Math.round(params.repetition * 3));
  const comps = components(env, 1 + Math.round(norm(params, 'complexity') * 3));
  const amp = Math.min(w, h) * lerp(0.01, 0.12, params.shapeSize / 100);
  const lw = params.lineWidth * unit * 1.6;
  const alpha = lerp(0.45, 1, norm(params, 'density'));
  const steps = Math.round(lerp(40, 200, norm(params, 'detail')));
  const disp = (x: number, y: number, t: number) => {
    let dx = 0;
    let dy = 0;
    for (const c of comps) {
      dx += Math.sin((y / h) * c.f * TAU + c.p + t * c.s) * c.a;
      dy += Math.cos((x / w) * c.f * TAU + c.p * 1.3 + t * c.s) * c.a;
    }
    return [x + dx * amp, y + dy * amp];
  };
  return (t: number) => {
    ctx.save();
    ctx.lineWidth = lw;
    ctx.globalAlpha = alpha;
    const pad = 0.08;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      // horizontal
      ctx.strokeStyle = env.ramp.css(k, 1);
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const [x, y] = disp(lerp(-pad, 1 + pad, s / steps) * w, lerp(-pad, 1 + pad, k) * h, t);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // vertical
      ctx.strokeStyle = env.ramp.css(1 - k, 0.85);
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const [x, y] = disp(lerp(-pad, 1 + pad, k) * w, lerp(-pad, 1 + pad, s / steps) * h, t);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  };
}

function ribbonsSketch(env: RenderEnv) {
  const { ctx, w, h, unit, params, rng } = env;
  const ribbons = Math.max(1, Math.round(lerp(1, 6, norm(params, 'complexity'))));
  const strands = Math.round(lerp(12, 80, (params.shapeCount - 3) / 297));
  const lw = params.lineWidth * unit * 0.8;
  const alpha = lerp(0.15, 0.8, norm(params, 'density'));
  const steps = Math.round(lerp(80, 300, norm(params, 'detail')));
  const R = Array.from({ length: ribbons }, (_, i) => ({
    y: h * (0.5 + (i - (ribbons - 1) / 2) * lerp(0.05, 0.2, norm(params, 'spacing'))),
    amp: h * lerp(0.08, 0.3, params.shapeSize / 100) * rng.range(0.6, 1.1),
    f: rng.range(0.6, 2.2),
    twist: rng.range(1, 4) * (1 + norm(params, 'randomness') * 2),
    p: rng.range(0, TAU),
    width: h * rng.range(0.03, 0.12),
    c0: rng.random(),
  }));
  return (t: number) => {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = lw;
    for (const r of R) {
      for (let s = 0; s < strands; s++) {
        const k = s / (strands - 1);
        ctx.strokeStyle = env.cyclicRamp.css((r.c0 + k * 0.6) % 1, alpha);
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const x = u * w;
          const tw = Math.sin(u * r.twist * TAU + r.p + t * 0.6);
          const y = r.y + Math.sin(u * r.f * TAU + r.p + t * 0.3) * r.amp + (k - 0.5) * r.width * tw * 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  };
}

export const waves: ArtGenerator = {
  id: 'waves',
  name: 'Wave Art',
  short: 'Waves',
  description: 'Sine harmonics stacked into ridgelines, interference fields, warped meshes and ribbons.',
  category: 'Mathematical',
  icon: 'Waves',
  animated: true,
  motion: 'Waves roll and interfere',
  variants: [
    { id: 'layers', name: 'Ridgelines', description: 'Stacked waveforms with occlusion' },
    { id: 'interference', name: 'Interference', description: 'Overlapping circular waves' },
    { id: 'mesh', name: 'Sine Mesh', description: 'A grid warped by harmonics' },
    { id: 'ribbons', name: 'Ribbons', description: 'Twisting bundles of strands' },
  ],
  uses: ['shapeCount', 'shapeSize', 'spacing', 'lineWidth', 'complexity', 'density', 'randomness', 'detail'],
  usesByVariant: {
    interference: ['complexity', 'repetition', 'density', 'movement'],
    mesh: ['repetition', 'shapeSize', 'lineWidth', 'complexity', 'density', 'detail'],
    ribbons: ['shapeCount', 'shapeSize', 'spacing', 'lineWidth', 'complexity', 'density', 'randomness', 'detail'],
  },
  defaults: { shapeCount: 60, shapeSize: 45, spacing: 30, lineWidth: 1.2, complexity: 45, density: 80, randomness: 30, detail: 60, repetition: 6, movement: 50 },
  ranges: { shapeCount: [30, 160], shapeSize: [25, 80], spacing: [10, 60], lineWidth: [0.6, 2.5], complexity: [15, 90], density: [40, 100], randomness: [0, 70], detail: [30, 80], repetition: [3, 14] },

  create(env) {
    const v = env.settings.variant;
    const draw =
      v === 'interference' ? interferenceSketch(env) : v === 'mesh' ? meshSketch(env) : v === 'ribbons' ? ribbonsSketch(env) : layersSketch(env);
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
  },
};
