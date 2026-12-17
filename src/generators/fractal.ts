// C. FRACTAL ART — escape-time sets (Julia, Mandelbrot, Burning Ship) and recursive trees.

import type { ArtGenerator, RenderEnv } from './types';
import { TAU, blitPixels, lerp, norm, paintBackground, pixelBuffer, smoothstep, type PixelBuffer } from './helpers';
import { hexToRgb } from '@/utils/color';

const JULIA_C: [number, number][] = [
  [-0.8, 0.156],
  [-0.4, 0.6],
  [0.285, 0.01],
  [-0.70176, -0.3842],
  [-0.835, -0.2321],
  [0.355, 0.355],
  [-0.54, 0.54],
  [-0.1, 0.651],
  [-0.7269, 0.1889],
  [0.37, 0.1],
  [-0.12, -0.77],
];

// [cx, cy, max zoom exponent (base 10)]
const MANDEL_SPOTS: [number, number, number][] = [
  [-0.6, 0, 0.1],
  [-0.743643887037151, 0.13182590420533, 3.6],
  [-0.7453, 0.1127, 3],
  [0.2549870375144766, -0.0005679790528465, 3],
  [-1.25066, 0.02012, 3.2],
  [-0.16, 1.0405, 2.2],
  [-0.761574, -0.0847596, 3.4],
  [-0.1011, 0.9563, 2.5],
];

const SHIP_SPOTS: [number, number, number][] = [
  [-0.45, -0.5, 0.05],
  [-1.762, -0.028, 1.6],
  [-1.7497, -0.0372, 2.4],
  [-1.861, -0.0023, 2.2],
];

interface EscapeData {
  mu: Float32Array; // smooth iteration count, -1 = inside
  buf: PixelBuffer;
  maxIter: number;
}

function computeEscape(env: RenderEnv, scale: number, cOverride?: [number, number]): EscapeData {
  const { params, rng } = env;
  const variant = env.settings.variant;
  const buf = pixelBuffer(env, scale, env.animating ? 500_000 : 3_000_000);
  const { pw, ph } = buf;
  const maxIter = Math.round(lerp(60, 520, norm(params, 'detail')));
  const rot = (params.rotation / 180) * Math.PI;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const cx0 = norm(params, 'complexity');
  const rnd = norm(params, 'randomness');

  const pr = rng.fork('fractal');
  let centerX = 0;
  let centerY = 0;
  let zoom = 1;
  let jc: [number, number] = [0, 0];

  if (variant === 'mandelbrot' || variant === 'ship') {
    const spots = variant === 'ship' ? SHIP_SPOTS : MANDEL_SPOTS;
    const spot = pr.pick(spots.slice(1));
    const useSpot = cx0 > 0.12;
    const s = useSpot ? spot : spots[0];
    zoom = Math.pow(10, s[2] * (useSpot ? cx0 : 0));
    const jitter = (rnd * 0.15) / zoom;
    centerX = s[0] + pr.range(-jitter, jitter);
    centerY = s[1] + pr.range(-jitter, jitter);
  } else {
    const base = pr.pick(JULIA_C);
    const a = pr.range(0, TAU);
    const m = rnd * 0.04;
    jc = cOverride ?? [base[0] + Math.cos(a) * m, base[1] + Math.sin(a) * m];
    zoom = lerp(0.85, 2.6, cx0);
    centerX = pr.range(-0.15, 0.15) * cx0;
    centerY = pr.range(-0.15, 0.15) * cx0;
  }

  const span = 3.2 / zoom; // world units across the shorter side
  const px = span / Math.min(pw, ph);
  const mu = new Float32Array(pw * ph);
  const bail = 256;
  const log2 = Math.log(2);

  for (let y = 0; y < ph; y++) {
    const wy = (y - ph / 2) * px;
    for (let x = 0; x < pw; x++) {
      const wx = (x - pw / 2) * px;
      const rx = wx * cr - wy * sr + centerX;
      const ry = wx * sr + wy * cr + centerY;
      let zx: number, zy: number, ccx: number, ccy: number;
      if (variant === 'julia' || variant === undefined) {
        zx = rx; zy = ry; ccx = jc[0]; ccy = jc[1];
      } else {
        zx = 0; zy = 0; ccx = rx; ccy = variant === 'ship' ? ry : -ry;
      }
      let i = 0;
      let zx2 = zx * zx;
      let zy2 = zy * zy;
      if (variant === 'ship') {
        while (zx2 + zy2 < bail && i < maxIter) {
          const ax = Math.abs(zx);
          const ay = Math.abs(zy);
          zy = 2 * ax * ay + ccy;
          zx = zx2 - zy2 + ccx;
          zx2 = zx * zx;
          zy2 = zy * zy;
          i++;
        }
      } else {
        while (zx2 + zy2 < bail && i < maxIter) {
          zy = 2 * zx * zy + ccy;
          zx = zx2 - zy2 + ccx;
          zx2 = zx * zx;
          zy2 = zy * zy;
          i++;
        }
      }
      const idx = y * pw + x;
      if (i >= maxIter) mu[idx] = -1;
      else {
        const logZn = Math.log(zx2 + zy2) / 2;
        const nu = Math.log(logZn / log2) / log2;
        mu[idx] = i + 1 - nu;
      }
    }
  }
  return { mu, buf, maxIter };
}

function colorize(env: RenderEnv, d: EscapeData, offset: number): void {
  const { mu, buf, maxIter } = d;
  const data = buf.data;
  const ramp = env.cyclicRamp;
  const lut = ramp.lut;
  const cycles = Math.max(1, env.params.repetition) * 0.5;
  const gamma = lerp(1.8, 0.45, norm(env.params, 'density'));
  const bg = hexToRgb(env.bg);
  const inner = hexToRgb(env.settings.colors.secondary);
  // Adaptive range: normalize between the image's own min and ~99th percentile escape values
  let lo = Infinity;
  const samples: number[] = [];
  for (let i = 0; i < mu.length; i += 7) {
    const m = mu[i];
    if (m < 0) continue;
    if (m < lo) lo = m;
    samples.push(m);
  }
  samples.sort((a, b) => a - b);
  const hi = samples.length ? samples[Math.floor(samples.length * 0.995)] : maxIter;
  const logLo = Math.log(Math.max(1, lo) + 1);
  const logSpan = Math.max(0.0001, Math.log(Math.max(hi, lo + 1) + 1) - logLo);
  for (let i = 0; i < mu.length; i++) {
    const o = i * 4;
    const m = mu[i];
    if (m < 0) {
      data[o] = bg.r * 0.7 + inner.r * 0.08;
      data[o + 1] = bg.g * 0.7 + inner.g * 0.08;
      data[o + 2] = bg.b * 0.7 + inner.b * 0.08;
      data[o + 3] = 255;
      continue;
    }
    const v = Math.min(1, (Math.log(m + 1) - logLo) / logSpan); // 0..1
    const li = ramp.wrapIndex(v * cycles + offset);
    const glow = Math.pow(smoothstep(0.02, 0.85, v), gamma);
    data[o] = bg.r + (lut[li] - bg.r) * glow;
    data[o + 1] = bg.g + (lut[li + 1] - bg.g) * glow;
    data[o + 2] = bg.b + (lut[li + 2] - bg.b) * glow;
    data[o + 3] = 255;
  }
  blitPixels(env, buf);
}

function treeSketch(env: RenderEnv) {
  const { ctx, w, h, unit, params, rng } = env;
  const depth = Math.round(lerp(6, 12, norm(params, 'complexity')));
  const spread = lerp(12, 48, params.rotation / 360) * (Math.PI / 180) + 0.15;
  const rnd = norm(params, 'randomness');
  const trunks = Math.round(params.symmetry) >= 3 ? Math.round(params.symmetry) : 1;
  const baseLen = (trunks > 1 ? 0.12 : 0.2) * Math.min(w, h) * lerp(0.6, 1.4, params.shapeSize / 100);
  const lw = params.lineWidth * unit * 4;
  const leaf = params.particleSize * unit * 1.8;
  const jit: number[] = [];
  for (let i = 0; i < 1 << (depth + 1); i++) jit.push(rng.range(-1, 1));

  const draw = (t: number) => {
    ctx.save();
    ctx.lineCap = 'round';
    const sway = Math.sin(t * 0.8) * 0.08 * norm(params, 'movement');
    const branch = (x: number, y: number, len: number, ang: number, d: number, id: number) => {
      const nx = x + Math.cos(ang) * len;
      const ny = y + Math.sin(ang) * len;
      const k = d / depth;
      ctx.strokeStyle = env.ramp.css(k, 1);
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = Math.max(0.4 * unit, lw * Math.pow(1 - k, 1.6));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      if (d >= depth) {
        ctx.fillStyle = env.colors[2] ?? env.colors[0];
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(nx, ny, leaf * (0.6 + Math.abs(jit[id % jit.length])), 0, TAU);
        ctx.fill();
        return;
      }
      const j = jit[id % jit.length] * rnd;
      const ratio = 0.72 + jit[(id * 7) % jit.length] * 0.08 * rnd;
      const s = spread * (1 + j * 0.6) + sway * Math.sin(t + d);
      branch(nx, ny, len * ratio, ang - s, d + 1, id * 2 + 1);
      branch(nx, ny, len * ratio, ang + s, d + 1, id * 2 + 2);
    };
    if (trunks === 1) {
      branch(w / 2, h * 0.96, baseLen, -Math.PI / 2, 0, 0);
    } else {
      for (let i = 0; i < trunks; i++) {
        branch(w / 2, h / 2, baseLen, (i / trunks) * TAU - Math.PI / 2 + t * 0.05, 0, i * 3);
      }
    }
    ctx.restore();
  };
  return {
    render: () => {
      paintBackground(env);
      draw(0);
    },
    frame: (t: number) => {
      paintBackground(env);
      draw(t);
    },
  };
}

export const fractal: ArtGenerator = {
  id: 'fractal',
  name: 'Fractal Art',
  short: 'Fractal',
  description: 'Infinite recursive structures: Julia & Mandelbrot sets, the Burning Ship and recursive trees.',
  category: 'Mathematical',
  icon: 'Snowflake',
  animated: true,
  motion: 'Colours cycle through the set',
  variants: [
    { id: 'julia', name: 'Julia Set', description: 'Swirling filled-Julia filaments' },
    { id: 'mandelbrot', name: 'Mandelbrot', description: 'Deep zooms into the Mandelbrot set' },
    { id: 'ship', name: 'Burning Ship', description: 'The jagged Burning Ship fractal' },
    { id: 'tree', name: 'Recursive Tree', description: 'Branching recursive growth' },
  ],
  uses: ['complexity', 'detail', 'rotation', 'repetition', 'randomness', 'density'],
  usesByVariant: {
    tree: ['complexity', 'rotation', 'randomness', 'symmetry', 'shapeSize', 'lineWidth', 'particleSize', 'movement'],
  },
  defaults: { complexity: 45, detail: 45, rotation: 0, repetition: 4, randomness: 40, density: 55, symmetry: 2, shapeSize: 55, lineWidth: 1.5, particleSize: 2, movement: 50 },
  ranges: { complexity: [10, 95], detail: [25, 70], rotation: [0, 360], repetition: [2, 10], randomness: [0, 100], density: [30, 85], symmetry: [2, 8], shapeSize: [40, 80], lineWidth: [0.8, 3], particleSize: [1, 4] },

  create(env) {
    if (env.settings.variant === 'tree') return treeSketch(env);
    let data: EscapeData | null = null;
    return {
      render: () => {
        data = computeEscape(env, 1);
        colorize(env, data, 0);
      },
      frame: (t) => {
        if (!data) data = computeEscape(env, 0.8);
        colorize(env, data, t * 0.04);
      },
    };
  },
};
