// D. PARTICLE ART — networks, orbits, bokeh swarms and spiral galaxies.

import type { ArtGenerator, RenderEnv } from './types';
import { TAU, lerp, norm, paintBackground, pickInk, fitCount } from './helpers';
import { rgba } from '@/utils/color';

interface Pt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  a: number; // polar angle (orbit/galaxy)
  d: number; // polar distance
  ring: number;
  glow: boolean;
}

function networkSketch(env: RenderEnv) {
  const { ctx, w, h, unit, params, rng, noise } = env;
  const total = Math.min(params.particleCount, 3500);
  const rnd = norm(params, 'randomness');
  const scale = 1 / (1000 * unit);
  const freq = lerp(1, 4, norm(params, 'complexity'));
  const make = (n: number): Pt[] => {
    const pts: Pt[] = [];
    let guard = 0;
    while (pts.length < n && guard++ < n * 30) {
      const x = rng.range(0, w);
      const y = rng.range(0, h);
      const dens = (noise.fbm2(x * scale * freq, y * scale * freq, 3) + 1) / 2;
      if (rng.random() > lerp(Math.pow(dens, 1.6) * 1.8, 1, rnd)) continue;
      pts.push({ x, y, vx: rng.range(-1, 1), vy: rng.range(-1, 1), r: params.particleSize * unit * rng.range(0.6, 1.8), color: pickInk(env), a: 0, d: 0, ring: 0, glow: rng.random() < 0.08 });
    }
    return pts;
  };
  let pts = make(total);
  let animPts: Pt[] | null = null;
  const maxD = params.connectionDistance * unit;
  const lineAlpha = lerp(0.3, 0.95, norm(params, 'density'));
  const lw = params.lineWidth * unit * 0.7;

  const draw = (list: Pt[]) => {
    paintBackground(env);
    ctx.save();
    if (maxD > 0) {
      // spatial hash for neighbour lookup
      const cell = Math.max(maxD, 1);
      const gw = Math.ceil(w / cell) + 1;
      const grid = new Map<number, number[]>();
      list.forEach((p, i) => {
        const k = Math.floor(p.y / cell) * gw + Math.floor(p.x / cell);
        const arr = grid.get(k);
        if (arr) arr.push(i);
        else grid.set(k, [i]);
      });
      ctx.lineWidth = lw;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const cx = Math.floor(p.x / cell);
        const cy = Math.floor(p.y / cell);
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const arr = grid.get((cy + oy) * gw + cx + ox);
            if (!arr) continue;
            for (const j of arr) {
              if (j <= i) continue;
              const q = list[j];
              const dx = p.x - q.x;
              const dy = p.y - q.y;
              const d2 = dx * dx + dy * dy;
              if (d2 > maxD * maxD) continue;
              const f = 1 - Math.sqrt(d2) / maxD;
              ctx.strokeStyle = rgba(p.color, f * f * lineAlpha);
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(q.x, q.y);
              ctx.stroke();
            }
          }
        }
      }
    }
    for (const p of list) {
      if (p.glow) {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 8);
        g.addColorStop(0, rgba(p.color, 0.5));
        g.addColorStop(1, rgba(p.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 8, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  };

  return {
    render: () => draw(pts),
    frame: (t: number, dt: number) => {
      if (!animPts) animPts = pts.slice(0, fitCount(Math.min(total, 900), env)).map((p) => ({ ...p }));
      const sp = lerp(0.05, 1.8, norm(params, 'movement')) * unit * Math.min(3, dt * 60);
      const m = env.mouse;
      for (const p of animPts) {
        const a = noise.noise3(p.x * scale * 2, p.y * scale * 2, t * 0.1) * TAU;
        p.x += (Math.cos(a) + p.vx * 0.3) * sp;
        p.y += (Math.sin(a) + p.vy * 0.3) * sp;
        if (m.active) {
          const dx = p.x - m.x;
          const dy = p.y - m.y;
          const d = Math.hypot(dx, dy);
          const R = 160 * unit;
          if (d < R && d > 0.01) {
            p.x += (dx / d) * (1 - d / R) * 4 * unit;
            p.y += (dy / d) * (1 - d / R) * 4 * unit;
          }
        }
        if (p.x < -10) p.x += w + 20;
        if (p.x > w + 10) p.x -= w + 20;
        if (p.y < -10) p.y += h + 20;
        if (p.y > h + 10) p.y -= h + 20;
      }
      draw(animPts);
    },
    dispose: () => {
      pts = [];
    },
  };
}

function orbitSketch(env: RenderEnv) {
  const { ctx, w, h, unit, params, rng, noise } = env;
  const rings = Math.max(2, Math.round(params.repetition * 1.5));
  const R = Math.min(w, h) * lerp(0.25, 0.5, params.shapeSize / 100);
  const spread = norm(params, 'randomness') * 0.12;
  const wav = lerp(2, 14, norm(params, 'complexity'));
  const pts: Pt[] = [];
  const total = params.particleCount * 3;
  for (let i = 0; i < total; i++) {
    const ring = rng.int(1, rings);
    const a = rng.range(0, TAU);
    const base = (ring / rings) * R;
    const wobble = noise.noise2(Math.cos(a) * wav * 0.3 + ring, Math.sin(a) * wav * 0.3) * R * 0.08;
    const d = base + wobble + rng.gaussian(0, R * spread * 0.4);
    pts.push({ x: 0, y: 0, vx: 0, vy: 0, r: params.particleSize * unit * rng.range(0.4, 1.2), color: env.ramp.css(ring / rings, 1), a, d, ring, glow: false });
  }
  const alpha = lerp(0.25, 1, norm(params, 'density'));
  const draw = (t: number, list: Pt[]) => {
    paintBackground(env);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.globalCompositeOperation = 'lighter';
    // faint guide circles
    ctx.lineWidth = params.lineWidth * unit * 0.5;
    for (let r = 1; r <= rings; r++) {
      ctx.strokeStyle = env.ramp.css(r / rings, 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, (r / rings) * R, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = alpha;
    const mv = lerp(0.05, 0.6, norm(params, 'movement'));
    for (const p of list) {
      const a = p.a + (t * mv * (p.ring % 2 ? 1 : -1)) / Math.sqrt(p.ring);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.cos(a) * p.d - p.r, Math.sin(a) * p.d - p.r, p.r * 2, p.r * 2);
    }
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.35);
    g.addColorStop(0, rgba(env.colors[2] ?? env.colors[0], 0.35));
    g.addColorStop(1, rgba(env.colors[2] ?? env.colors[0], 0));
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    ctx.restore();
  };
  let animList: Pt[] | null = null;
  return {
    render: () => draw(0, pts),
    frame: (t: number) => {
      if (!animList) animList = pts.slice(0, fitCount(pts.length, env));
      draw(t, animList);
    },
  };
}

function swarmSketch(env: RenderEnv) {
  const { ctx, w, h, unit, params, rng, noise } = env;
  const scale = 1 / (1000 * unit);
  const freq = lerp(0.8, 4, norm(params, 'complexity'));
  const pts: Pt[] = [];
  const total = params.particleCount * 3;
  // Seed clusters by walking along the noise field
  const walkers = Math.max(20, Math.round(total / 30));
  for (let k = 0; k < walkers; k++) {
    let x = rng.range(0, w);
    let y = rng.range(0, h);
    const color = pickInk(env);
    const per = Math.round(total / walkers);
    for (let i = 0; i < per; i++) {
      const a = noise.noise2(x * scale * freq, y * scale * freq) * TAU * 1.5;
      x += Math.cos(a) * lerp(1, 9, norm(params, 'movement')) * unit + rng.gaussian(0, 2 * unit * (1 + norm(params, 'randomness') * 6));
      y += Math.sin(a) * lerp(1, 9, norm(params, 'movement')) * unit + rng.gaussian(0, 2 * unit * (1 + norm(params, 'randomness') * 6));
      const big = rng.random() < 0.02;
      pts.push({ x, y, vx: 0, vy: 0, r: params.particleSize * unit * (big ? rng.range(6, 16) : rng.range(0.3, 1.3)), color, a: rng.range(0, TAU), d: 0, ring: 0, glow: big });
    }
  }
  const alpha = lerp(0.3, 1, norm(params, 'density'));
  const draw = (t: number, list: Pt[]) => {
    paintBackground(env);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of list) {
      const ox = Math.sin(t * 0.6 + p.a) * 6 * unit * norm(params, 'movement');
      const oy = Math.cos(t * 0.5 + p.a * 1.3) * 6 * unit * norm(params, 'movement');
      const x = p.x + ox;
      const y = p.y + oy;
      if (p.glow) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, p.r);
        g.addColorStop(0, rgba(p.color, 0.3 * alpha));
        g.addColorStop(0.7, rgba(p.color, 0.14 * alpha));
        g.addColorStop(1, rgba(p.color, 0));
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = rgba(p.color, alpha * 0.8);
      }
      ctx.beginPath();
      ctx.arc(x, y, p.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  };
  let animList: Pt[] | null = null;
  return {
    render: () => draw(0, pts),
    frame: (t: number) => {
      if (!animList) animList = pts.filter((_, i) => i % Math.max(1, Math.ceil(pts.length / env.animParticleCap)) === 0);
      draw(t, animList);
    },
  };
}

function galaxySketch(env: RenderEnv) {
  const { ctx, w, h, unit, params, rng } = env;
  const arms = Math.max(2, Math.round(params.symmetry));
  const R = Math.min(w, h) * lerp(0.35, 0.62, params.shapeSize / 100);
  const twist = lerp(1.5, 7, norm(params, 'complexity'));
  const spread = lerp(0.08, 0.6, norm(params, 'randomness'));
  const tilt = (params.rotation / 180) * Math.PI;
  const pts: Pt[] = [];
  const total = params.particleCount * 5;
  for (let i = 0; i < total; i++) {
    const arm = i % arms;
    const r = Math.pow(rng.random(), 0.8);
    const a = (arm / arms) * TAU + r * twist + rng.gaussian(0, spread * (1 - r * 0.5));
    const d = r * R + rng.gaussian(0, R * 0.02);
    pts.push({ x: 0, y: 0, vx: 0, vy: 0, r: params.particleSize * unit * rng.range(0.3, 1.1) * (1 - r * 0.4), color: env.ramp.css(1 - r, 1), a, d, ring: r, glow: false });
  }
  // background stars
  const stars: Pt[] = [];
  for (let i = 0; i < 400; i++) stars.push({ x: rng.range(0, w), y: rng.range(0, h), vx: 0, vy: 0, r: rng.range(0.3, 1.2) * unit, color: '#ffffff', a: rng.random(), d: 0, ring: 0, glow: false });
  const alpha = lerp(0.3, 1, norm(params, 'density'));
  const squash = lerp(1, 0.55, norm(params, 'spacing'));

  const draw = (t: number, list: Pt[]) => {
    paintBackground(env);
    ctx.save();
    for (const s of stars) {
      ctx.fillStyle = rgba(s.color, 0.25 + 0.5 * s.a * (0.6 + 0.4 * Math.sin(t * 2 + s.a * 10)));
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.translate(w / 2, h / 2);
    ctx.rotate(tilt);
    ctx.scale(1, squash);
    ctx.globalCompositeOperation = 'lighter';
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.5);
    core.addColorStop(0, rgba(env.ramp.hex(0), 0.6));
    core.addColorStop(0.3, rgba(env.ramp.hex(0.2), 0.2));
    core.addColorStop(1, rgba(env.ramp.hex(0.5), 0));
    ctx.fillStyle = core;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    ctx.globalAlpha = alpha;
    const mv = lerp(0.02, 0.4, norm(params, 'movement'));
    for (const p of list) {
      const a = p.a - (t * mv) / (0.2 + p.ring);
      ctx.fillStyle = p.color;
      const s = p.r * 2;
      ctx.fillRect(Math.cos(a) * p.d, Math.sin(a) * p.d, s, s);
    }
    ctx.restore();
  };
  let animList: Pt[] | null = null;
  return {
    render: () => draw(0, pts),
    frame: (t: number) => {
      if (!animList) animList = pts.filter((_, i) => i % Math.max(1, Math.ceil(pts.length / (env.animParticleCap * 2))) === 0);
      draw(t, animList);
    },
  };
}

export const particles: ArtGenerator = {
  id: 'particles',
  name: 'Particle Art',
  short: 'Particles',
  description: 'Thousands of particles forming constellations, orbits, bokeh swarms and spiral galaxies.',
  category: 'Cosmic',
  icon: 'Sparkles',
  animated: true,
  motion: 'Particles drift, orbit and react to your cursor',
  variants: [
    { id: 'network', name: 'Constellation', description: 'Particles linked into a network' },
    { id: 'orbit', name: 'Orbits', description: 'Circular particle rings' },
    { id: 'swarm', name: 'Bokeh Swarm', description: 'Organic clusters with soft bokeh' },
    { id: 'galaxy', name: 'Spiral Galaxy', description: 'A glowing spiral of stars' },
  ],
  uses: ['particleCount', 'particleSize', 'connectionDistance', 'movement', 'lineWidth', 'density', 'complexity', 'randomness'],
  usesByVariant: {
    orbit: ['particleCount', 'particleSize', 'movement', 'shapeSize', 'repetition', 'lineWidth', 'density', 'complexity', 'randomness'],
    swarm: ['particleCount', 'particleSize', 'movement', 'density', 'complexity', 'randomness'],
    galaxy: ['particleCount', 'particleSize', 'movement', 'shapeSize', 'symmetry', 'rotation', 'spacing', 'density', 'complexity', 'randomness'],
  },
  defaults: { particleCount: 1400, particleSize: 2, connectionDistance: 80, movement: 40, lineWidth: 1, density: 55, complexity: 40, randomness: 35, repetition: 6, shapeSize: 70, symmetry: 3, rotation: 20, spacing: 30 },
  ranges: { particleCount: [600, 3000], particleSize: [0.8, 4], connectionDistance: [40, 140], movement: [20, 80], lineWidth: [0.5, 2], density: [30, 90], complexity: [10, 90], randomness: [10, 80], repetition: [3, 12], shapeSize: [50, 95], symmetry: [2, 6], rotation: [0, 180], spacing: [0, 60] },

  create(env) {
    switch (env.settings.variant) {
      case 'orbit':
        return orbitSketch(env);
      case 'swarm':
        return swarmSketch(env);
      case 'galaxy':
        return galaxySketch(env);
      default:
        return networkSketch(env);
    }
  },
};
