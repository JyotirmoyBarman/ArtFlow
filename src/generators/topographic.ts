// H. TOPOGRAPHIC ART — elevation maps traced with marching-squares contour lines.

import type { ArtGenerator, RenderEnv } from './types';
import { blitPixels, lerp, norm, paintBackground, pixelBuffer } from './helpers';
import { hexToRgb, mixHex, rgba } from '@/utils/color';

// edges: 0 top, 1 right, 2 bottom, 3 left
const SEGMENTS: number[][] = [
  [], [3, 2], [2, 1], [3, 1], [0, 1], [0, 1, 3, 2], [0, 2], [0, 3],
  [0, 3], [0, 2], [0, 3, 2, 1], [0, 1], [3, 1], [2, 1], [3, 2], [],
];

function makeHeight(env: RenderEnv) {
  const { params, noise, unit, rng } = env;
  const variant = env.settings.variant;
  const freq = lerp(0.8, 4.5, norm(params, 'complexity'));
  const octaves = 2 + Math.round(norm(params, 'detail') * 4);
  const scale = 1 / (1000 * unit);
  const warp = norm(params, 'randomness') * 0.6;
  const ox = rng.range(-100, 100);
  const oy = rng.range(-100, 100);
  const cx = env.w / 2;
  const cy = env.h / 2;
  const maxR = Math.min(env.w, env.h) * lerp(0.35, 0.7, params.shapeSize / 100);
  return (x: number, y: number, z: number) => {
    const nx = x * scale * freq + ox;
    const ny = y * scale * freq + oy;
    const wx = warp ? noise.noise3(nx * 0.5, ny * 0.5, z + 7) * warp : 0;
    let v = noise.fbm3(nx + wx, ny + wx, z, octaves);
    if (variant === 'islands') {
      const d = Math.hypot(x - cx, y - cy) / maxR;
      v = v * 0.75 + 0.35 - d * d * 0.8;
    }
    return v;
  };
}

export const topographic: ArtGenerator = {
  id: 'topographic',
  name: 'Topographic',
  short: 'Topo',
  description: 'Elevation fields traced as contour lines, banded terrain and imaginary islands.',
  category: 'Organic',
  icon: 'Mountain',
  animated: true,
  motion: 'Terrain slowly shifts beneath the lines',
  variants: [
    { id: 'contours', name: 'Contour Lines', description: 'Pure elevation linework' },
    { id: 'filled', name: 'Banded Terrain', description: 'Filled elevation bands' },
    { id: 'islands', name: 'Islands', description: 'An archipelago with sea and shore' },
  ],
  uses: ['complexity', 'detail', 'repetition', 'lineWidth', 'randomness', 'density'],
  usesByVariant: {
    islands: ['complexity', 'detail', 'repetition', 'lineWidth', 'randomness', 'density', 'shapeSize'],
  },
  defaults: { complexity: 35, detail: 55, repetition: 10, lineWidth: 1, randomness: 30, density: 60, shapeSize: 60 },
  ranges: { complexity: [10, 75], detail: [30, 80], repetition: [6, 20], lineWidth: [0.5, 2.2], randomness: [0, 80], density: [30, 90], shapeSize: [40, 85] },

  create(env) {
    const { ctx, w, h, unit, params } = env;
    const variant = env.settings.variant;
    const height = makeHeight(env);
    const levels = Math.max(4, Math.round(params.repetition * 2.5));
    const lw = params.lineWidth * unit * 1.2;
    const fillAlpha = norm(params, 'density');
    const seaColor = mixHex(env.bg, env.settings.colors.secondary, 0.25);

    const draw = (t: number) => {
      paintBackground(env);
      const z = t * 0.035;
      const cellBase = lerp(12, 3.5, norm(params, 'detail')) * unit;
      const cell = env.animating ? cellBase * 1.8 : cellBase;
      const gw = Math.ceil(w / cell) + 2;
      const gh = Math.ceil(h / cell) + 2;
      const g = new Float32Array(gw * gh);
      let min = Infinity;
      let max = -Infinity;
      for (let j = 0; j < gh; j++) {
        for (let i = 0; i < gw; i++) {
          const v = height(i * cell, j * cell, z);
          g[j * gw + i] = v;
          if (v < min) min = v;
          if (v > max) max = v;
        }
      }
      const range = max - min || 1;
      for (let k = 0; k < g.length; k++) g[k] = (g[k] - min) / range;
      const sea = variant === 'islands' ? 0.42 : -1;

      // filled bands
      if (variant !== 'contours') {
        const buf = pixelBuffer(env, env.animating ? 0.3 : 0.5, 1_200_000);
        const { pw, ph, data } = buf;
        const lut = env.ramp.lut;
        const sx = w / pw;
        const seaRgb = hexToRgb(seaColor);
        const bg = hexToRgb(env.bg);
        for (let y = 0; y < ph; y++) {
          for (let x = 0; x < pw; x++) {
            // bilinear sample from the grid (fast + consistent with contours)
            const gx = (x * sx) / cell;
            const gy = (y * sx) / cell;
            const i0 = Math.floor(gx);
            const j0 = Math.floor(gy);
            const fx = gx - i0;
            const fy = gy - j0;
            const a = g[j0 * gw + i0];
            const b = g[j0 * gw + i0 + 1];
            const c = g[(j0 + 1) * gw + i0 + 1];
            const d = g[(j0 + 1) * gw + i0];
            const v = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * fx * fy + d * (1 - fx) * fy;
            const o = (y * pw + x) * 4;
            if (v < sea) {
              const deep = v / sea;
              data[o] = bg.r + (seaRgb.r - bg.r) * deep;
              data[o + 1] = bg.g + (seaRgb.g - bg.g) * deep;
              data[o + 2] = bg.b + (seaRgb.b - bg.b) * deep;
            } else {
              const lv = sea > 0 ? (v - sea) / (1 - sea) : v;
              const q = Math.floor(lv * levels) / levels;
              const li = env.ramp.index(q);
              const f = 0.25 + fillAlpha * 0.75;
              data[o] = bg.r + (lut[li] - bg.r) * f;
              data[o + 1] = bg.g + (lut[li + 1] - bg.g) * f;
              data[o + 2] = bg.b + (lut[li + 2] - bg.b) * f;
            }
            data[o + 3] = 255;
          }
        }
        blitPixels(env, buf);
      }

      // contour lines via marching squares
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const totalLevels = sea > 0 ? levels + 6 : levels;
      for (let l = 1; l < totalLevels; l++) {
        let L: number;
        let isSea = false;
        if (sea > 0) {
          if (l <= 6) {
            L = (l / 7) * sea;
            isSea = true;
          } else {
            L = sea + ((l - 6) / levels) * (1 - sea);
          }
        } else {
          L = l / levels;
        }
        const major = !isSea && l % 5 === 0;
        const lk = sea > 0 ? (isSea ? 0 : (l - 6) / levels) : l / levels;
        if (variant === 'contours') {
          ctx.strokeStyle = env.ramp.css(lk, 0.4 + fillAlpha * 0.6);
        } else if (isSea) {
          ctx.strokeStyle = rgba(env.settings.colors.secondary, 0.25);
        } else {
          ctx.strokeStyle = rgba(env.bg, 0.55);
        }
        ctx.lineWidth = lw * (major ? 2.2 : 1) * (isSea ? 0.6 : 1);
        ctx.beginPath();
        for (let j = 0; j < gh - 1; j++) {
          for (let i = 0; i < gw - 1; i++) {
            const a = g[j * gw + i];
            const b = g[j * gw + i + 1];
            const c = g[(j + 1) * gw + i + 1];
            const d = g[(j + 1) * gw + i];
            const idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
            if (idx === 0 || idx === 15) continue;
            const segs = SEGMENTS[idx];
            for (let s = 0; s < segs.length; s += 2) {
              for (let e = 0; e < 2; e++) {
                const edge = segs[s + e];
                let x = 0;
                let y = 0;
                if (edge === 0) {
                  x = i + (L - a) / (b - a);
                  y = j;
                } else if (edge === 1) {
                  x = i + 1;
                  y = j + (L - b) / (c - b);
                } else if (edge === 2) {
                  x = i + (L - d) / (c - d);
                  y = j + 1;
                } else {
                  x = i;
                  y = j + (L - a) / (d - a);
                }
                if (e === 0) ctx.moveTo(x * cell, y * cell);
                else ctx.lineTo(x * cell, y * cell);
              }
            }
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    };
    return { render: () => draw(0), frame: (t) => draw(t) };
  },
};
