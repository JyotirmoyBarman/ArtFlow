// BONUS: STRANGE ATTRACTORS — millions of iterations of a chaotic map, tone-mapped into light.

import type { ArtGenerator, RenderEnv } from './types';
import { blitPixels, lerp, norm, pixelBuffer } from './helpers';
import { hexToRgb } from '@/utils/color';
import type { Rng } from '@/utils/random';

type Coeffs = [number, number, number, number];

const CURATED: Record<string, Coeffs[]> = {
  clifford: [
    [-1.4, 1.6, 1.0, 0.7],
    [1.7, 1.7, 0.6, 1.2],
    [-1.7, 1.3, -0.1, -1.2],
    [-1.8, -2.0, -0.5, -0.9],
    [1.5, -1.8, 1.6, 0.9],
  ],
  dejong: [
    [1.4, -2.3, 2.4, -2.1],
    [2.01, -2.53, 1.61, -0.33],
    [-2.7, -0.09, -0.86, -2.2],
    [-0.827, -1.637, 1.659, -0.943],
    [-2.24, 0.43, -0.65, -2.43],
  ],
};

function step(variant: string, x: number, y: number, k: Coeffs): [number, number] {
  const [a, b, c, d] = k;
  if (variant === 'dejong') return [Math.sin(a * y) - Math.cos(b * x), Math.sin(c * x) - Math.cos(d * y)];
  return [Math.sin(a * y) + c * Math.cos(a * x), Math.sin(b * x) + d * Math.cos(b * y)];
}

function coverage(variant: string, k: Coeffs): number {
  let x = 0.1;
  let y = 0.1;
  const seen = new Set<number>();
  for (let i = 0; i < 4000; i++) {
    [x, y] = step(variant, x, y, k);
    if (i > 100) seen.add(Math.floor((x + 3) * 12) * 100 + Math.floor((y + 3) * 12));
  }
  return seen.size;
}

function chooseCoeffs(variant: string, rng: Rng, complexity: number, randomness: number): Coeffs {
  const list = CURATED[variant] ?? CURATED.clifford;
  const base = rng.pick(list);
  if (randomness < 0.15) return base;
  const mag = variant === 'dejong' ? 3 : 2.1;
  const scale = lerp(0.75, 1.15, complexity);
  for (let tries = 0; tries < 40; tries++) {
    const k: Coeffs =
      variant === 'dejong'
        ? [rng.range(-mag, mag) * scale, rng.range(-mag, mag) * scale, rng.range(-mag, mag) * scale, rng.range(-mag, mag) * scale]
        : [rng.range(-mag, mag) * scale, rng.range(-mag, mag) * scale, rng.range(-1.4, 1.4) * scale, rng.range(-1.4, 1.4) * scale];
    // blend from the curated base toward the random candidate
    const mixed = base.map((v, i) => lerp(v, k[i], randomness)) as Coeffs;
    if (coverage(variant, mixed) > 520) return mixed;
  }
  return base;
}

function renderAttractor(env: RenderEnv, k: Coeffs, scale: number, iterations: number) {
  const variant = env.settings.variant === 'dejong' ? 'dejong' : 'clifford';
  const buf = pixelBuffer(env, scale, 4_000_000);
  const { pw, ph, data } = buf;
  const count = new Float32Array(pw * ph);
  const hue = new Float32Array(pw * ph);
  // bounds
  let x = 0.1;
  let y = 0.1;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < 20000; i++) {
    [x, y] = step(variant, x, y, k);
    if (i < 50) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const rot = (env.params.rotation / 180) * Math.PI;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const ext = Math.max(maxX - minX, maxY - minY) / 2 || 1;
  const fit = (Math.min(pw, ph) * lerp(0.3, 0.55, env.params.shapeSize / 100)) / ext;
  for (let i = 0; i < iterations; i++) {
    const [nx, ny] = step(variant, x, y, k);
    const dx = nx - x;
    const dy = ny - y;
    x = nx;
    y = ny;
    const rx = (x - cx) * cr - (y - cy) * sr;
    const ry = (x - cx) * sr + (y - cy) * cr;
    const px = (pw / 2 + rx * fit) | 0;
    const py = (ph / 2 + ry * fit) | 0;
    if (px < 0 || py < 0 || px >= pw || py >= ph) continue;
    const idx = py * pw + px;
    count[idx] += 1;
    hue[idx] += Math.atan2(dy, dx) / (Math.PI * 2) + 0.5;
  }
  let max = 0;
  for (let i = 0; i < count.length; i++) if (count[i] > max) max = count[i];
  const logMax = Math.log(1 + max);
  const gamma = lerp(1.4, 0.35, norm(env.params, 'density'));
  const bg = hexToRgb(env.bg);
  const lut = env.cyclicRamp.lut;
  const spread = lerp(0.4, 1.6, norm(env.params, 'repetition'));
  for (let i = 0; i < count.length; i++) {
    const o = i * 4;
    const c = count[i];
    if (c === 0) {
      data[o] = bg.r; data[o + 1] = bg.g; data[o + 2] = bg.b; data[o + 3] = 255;
      continue;
    }
    const b = Math.pow(Math.log(1 + c) / logMax, gamma);
    const li = env.cyclicRamp.wrapIndex((hue[i] / c) * spread);
    const hi = Math.max(0, b - 0.8) * 2.5;
    const r = lut[li] + (255 - lut[li]) * hi * 0.6;
    const g = lut[li + 1] + (255 - lut[li + 1]) * hi * 0.6;
    const bl = lut[li + 2] + (255 - lut[li + 2]) * hi * 0.6;
    data[o] = bg.r + (r - bg.r) * b;
    data[o + 1] = bg.g + (g - bg.g) * b;
    data[o + 2] = bg.b + (bl - bg.b) * b;
    data[o + 3] = 255;
  }
  blitPixels(env, buf);
}

export const attractor: ArtGenerator = {
  id: 'attractor',
  name: 'Strange Attractor',
  short: 'Attractor',
  description: 'Chaotic dynamical systems iterated millions of times into luminous silk.',
  category: 'Cosmic',
  icon: 'Orbit',
  animated: true,
  motion: 'The attractor slowly morphs its shape',
  variants: [
    { id: 'clifford', name: 'Clifford', description: 'Pickover–Clifford attractor' },
    { id: 'dejong', name: 'De Jong', description: 'Peter de Jong attractor' },
  ],
  uses: ['particleCount', 'complexity', 'randomness', 'density', 'rotation', 'shapeSize', 'repetition', 'movement'],
  defaults: { particleCount: 3500, complexity: 50, randomness: 55, density: 55, rotation: 0, shapeSize: 80, repetition: 6, movement: 40 },
  ranges: { particleCount: [2500, 6000], complexity: [20, 90], randomness: [20, 100], density: [35, 85], rotation: [0, 360], shapeSize: [65, 95], repetition: [2, 14] },

  create(env) {
    const variant = env.settings.variant === 'dejong' ? 'dejong' : 'clifford';
    const k = chooseCoeffs(variant, env.rng.fork('coeffs'), norm(env.params, 'complexity'), norm(env.params, 'randomness'));
    return {
      render: () => {
        const area = env.w * env.h * env.pixelScale * env.pixelScale;
        const iters = Math.min(9_000_000, Math.round(env.params.particleCount * 120 * Math.max(1, area / 900_000)));
        renderAttractor(env, k, 1, iters);
      },
      frame: (t) => {
        const m = lerp(0.02, 0.25, norm(env.params, 'movement'));
        const kk: Coeffs = [k[0] + Math.sin(t * 0.11) * m, k[1] + Math.cos(t * 0.09) * m, k[2] + Math.sin(t * 0.07) * m * 0.5, k[3] + Math.cos(t * 0.13) * m * 0.5];
        renderAttractor(env, kk, 0.5, Math.min(260_000, env.params.particleCount * 50));
      },
    };
  },
};
