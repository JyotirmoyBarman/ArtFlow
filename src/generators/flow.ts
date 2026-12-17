// A. FLOW FIELDS — particles traced through a noise-driven vector field.

import type { ArtGenerator, RenderEnv } from './types';
import { TAU, fadeBackground, fitCount, lerp, norm, paintBackground } from './helpers';
import { rgba } from '@/utils/color';

function makeField(env: RenderEnv) {
  const { params, noise, unit } = env;
  const variant = env.settings.variant;
  const freq = lerp(0.6, 5.5, norm(params, 'complexity'));
  const octaves = 1 + Math.round(norm(params, 'detail') * 3);
  const turns = lerp(1, 3.2, norm(params, 'randomness'));
  const base = (params.rotation / 360) * TAU;
  const scale = 1 / (1000 * unit);

  if (variant === 'curl') {
    const eps = 0.0008;
    return (x: number, y: number, z: number) => {
      const nx = x * scale * freq;
      const ny = y * scale * freq;
      const dx = noise.fbm3(nx + eps, ny, z, octaves) - noise.fbm3(nx - eps, ny, z, octaves);
      const dy = noise.fbm3(nx, ny + eps, z, octaves) - noise.fbm3(nx, ny - eps, z, octaves);
      return Math.atan2(-dx, dy) + base;
    };
  }
  return (x: number, y: number, z: number) =>
    noise.fbm3(x * scale * freq, y * scale * freq, z, octaves) * Math.PI * turns + base;
}

export const flow: ArtGenerator = {
  id: 'flow',
  name: 'Flow Fields',
  short: 'Flow',
  description: 'Particles traced through invisible currents of noise, leaving silky organic trails.',
  category: 'Organic',
  icon: 'Wind',
  animated: true,
  motion: 'Particles drift through an evolving current',
  variants: [
    { id: 'curves', name: 'Silk Curves', description: 'Fine flowing hairlines' },
    { id: 'ribbons', name: 'Ribbons', description: 'Layered paper-like ribbons' },
    { id: 'dots', name: 'Stipple', description: 'Trails rendered as glowing dots' },
    { id: 'curl', name: 'Curl Vortex', description: 'Swirling divergence-free curl noise' },
  ],
  uses: ['particleCount', 'lineWidth', 'trailLength', 'movement', 'complexity', 'randomness', 'density', 'detail', 'rotation'],
  usesByVariant: {
    dots: ['particleCount', 'particleSize', 'trailLength', 'movement', 'complexity', 'randomness', 'density', 'detail', 'rotation'],
  },
  defaults: { particleCount: 2200, lineWidth: 1, trailLength: 55, movement: 45, complexity: 35, randomness: 35, density: 65, detail: 40, rotation: 0, particleSize: 1.4 },
  ranges: { particleCount: [800, 4000], lineWidth: [0.4, 3], trailLength: [25, 90], movement: [20, 80], complexity: [10, 80], randomness: [10, 80], density: [40, 90], detail: [10, 80], rotation: [0, 360], particleSize: [0.6, 3] },

  create(env) {
    const { ctx, w, h, unit, params, rng } = env;
    const variant = env.settings.variant;
    const field = makeField(env);
    const stepLen = lerp(0.6, 4.5, norm(params, 'movement')) * unit;
    const steps = Math.round(lerp(15, 420, norm(params, 'trailLength')));
    const alpha = lerp(0.2, 0.95, norm(params, 'density'));
    const lw = params.lineWidth * unit * 1.4;
    const colorFreq = 0.9;
    const scale = 1 / (1000 * unit);

    const colorAt = (x: number, y: number, jitter: number) => {
      const t = (env.noiseB.noise2(x * scale * colorFreq, y * scale * colorFreq) + 1) / 2;
      return env.ramp.css(Math.min(1, Math.max(0, t + jitter)), 1);
    };

    const trace = (sx: number, sy: number, z: number, n: number) => {
      const pts: number[] = [sx, sy];
      let x = sx;
      let y = sy;
      for (let i = 0; i < n; i++) {
        const a = field(x, y, z);
        x += Math.cos(a) * stepLen;
        y += Math.sin(a) * stepLen;
        if (x < -w * 0.1 || x > w * 1.1 || y < -h * 0.1 || y > h * 1.1) break;
        pts.push(x, y);
      }
      return pts;
    };

    const strokePts = (pts: number[]) => {
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.stroke();
    };

    const render = () => {
      paintBackground(env);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const count = variant === 'ribbons' ? Math.max(60, Math.round(params.particleCount / 8)) : params.particleCount;
      const z = 0;
      if (variant === 'curl') ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < count; i++) {
        const sx = rng.range(-0.05, 1.05) * w;
        const sy = rng.range(-0.05, 1.05) * h;
        const jitter = rng.range(-0.12, 0.12) * norm(params, 'randomness');
        const color = colorAt(sx, sy, jitter);
        const len = Math.round(steps * rng.range(0.5, 1));
        const pts = trace(sx, sy, z, len);
        if (pts.length < 4) continue;
        if (variant === 'ribbons') {
          const width = lw * rng.range(3, 9);
          ctx.globalAlpha = Math.min(1, alpha * 0.9);
          ctx.strokeStyle = rgba(env.bg, 0.55);
          ctx.lineWidth = width + 2.5 * unit;
          strokePts(pts);
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          strokePts(pts);
        } else if (variant === 'dots') {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = color;
          const every = 3;
          for (let k = 0; k < pts.length; k += 2 * every) {
            const r = params.particleSize * unit * (1.5 - k / pts.length);
            ctx.beginPath();
            ctx.arc(pts[k], pts[k + 1], Math.max(0.3 * unit, r), 0, TAU);
            ctx.fill();
          }
        } else {
          ctx.globalAlpha = variant === 'curl' ? alpha * 0.35 : alpha;
          ctx.strokeStyle = color;
          ctx.lineWidth = lw * rng.range(0.5, 1.3);
          strokePts(pts);
        }
      }
      ctx.restore();
    };

    // ---- Animation state ----
    interface P { x: number; y: number; life: number; age: number; color: string; size: number }
    let particles: P[] | null = null;
    const animRng = rng.fork('anim');
    const spawn = (p?: P): P => {
      const x = animRng.range(0, w);
      const y = animRng.range(0, h);
      const np: P = p ?? { x, y, life: 0, age: 0, color: '', size: 1 };
      np.x = x;
      np.y = y;
      np.age = 0;
      np.life = animRng.range(60, 60 + steps * 1.5);
      np.color = colorAt(x, y, animRng.range(-0.1, 0.1));
      np.size = animRng.range(0.6, 1.4);
      return np;
    };

    const frame = (t: number, dt: number) => {
      const count = fitCount(params.particleCount, env);
      if (!particles) {
        paintBackground(env);
        particles = Array.from({ length: count }, () => {
          const p = spawn();
          p.age = animRng.range(0, p.life);
          return p;
        });
      }
      const fade = lerp(0.2, 0.012, norm(params, 'trailLength'));
      fadeBackground(env, Math.min(1, fade * dt * 60));
      const z = t * 0.06;
      const speed = Math.min(3, dt * 60);
      const m = env.mouse;
      const mr = 140 * unit;
      ctx.save();
      ctx.lineCap = 'round';
      if (variant === 'curl') ctx.globalCompositeOperation = 'lighter';
      for (const p of particles) {
        const a = field(p.x, p.y, z);
        let nx = p.x + Math.cos(a) * stepLen * 1.4 * speed;
        let ny = p.y + Math.sin(a) * stepLen * 1.4 * speed;
        if (m.active) {
          const dx = nx - m.x;
          const dy = ny - m.y;
          const d = Math.hypot(dx, dy);
          if (d < mr && d > 0.001) {
            const f = (1 - d / mr) * 6 * unit;
            nx += (dx / d) * f;
            ny += (dy / d) * f;
          }
        }
        ctx.globalAlpha = variant === 'curl' ? alpha * 0.5 : alpha;
        if (variant === 'dots') {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(nx, ny, params.particleSize * unit * p.size, 0, TAU);
          ctx.fill();
        } else {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = lw * p.size * (variant === 'ribbons' ? 4 : 1);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        }
        p.x = nx;
        p.y = ny;
        p.age += speed;
        if (p.age > p.life || nx < 0 || nx > w || ny < 0 || ny > h) spawn(p);
      }
      ctx.restore();
    };

    return { render, frame };
  },
};
