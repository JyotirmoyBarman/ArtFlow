// B. GEOMETRIC ART — repeating polygons, symmetry and mathematical arrangements.

import type { ArtGenerator } from './types';
import { TAU, lerp, norm, polygonPath, timeSketch } from './helpers';
import { rgba } from '@/utils/color';

export const geometric: ArtGenerator = {
  id: 'geometric',
  name: 'Geometric',
  short: 'Geometry',
  description: 'Precise polygons, grids and rotating tunnels built on symmetry and repetition.',
  category: 'Mathematical',
  icon: 'Hexagon',
  animated: true,
  motion: 'Polygons rotate in layered rhythm',
  variants: [
    { id: 'grid', name: 'Polygon Grid', description: 'A tiled grid of nested polygons' },
    { id: 'radial', name: 'Radial Rings', description: 'Rings of shapes around a center' },
    { id: 'tunnel', name: 'Rotating Tunnel', description: 'Polygons spiralling inward' },
    { id: 'truchet', name: 'Truchet Tiles', description: 'Connected arcs forming mazes' },
  ],
  uses: ['shapeSize', 'rotation', 'spacing', 'symmetry', 'lineWidth', 'complexity', 'density', 'repetition', 'randomness'],
  usesByVariant: {
    tunnel: ['shapeCount', 'shapeSize', 'rotation', 'symmetry', 'lineWidth', 'density', 'randomness', 'complexity'],
    truchet: ['lineWidth', 'repetition', 'randomness', 'density', 'spacing', 'complexity'],
    radial: ['shapeSize', 'rotation', 'symmetry', 'lineWidth', 'complexity', 'density', 'repetition', 'randomness', 'spacing'],
  },
  defaults: { shapeSize: 70, rotation: 15, spacing: 20, symmetry: 6, lineWidth: 1.5, complexity: 45, density: 45, repetition: 7, randomness: 40, shapeCount: 80 },
  ranges: { shapeSize: [40, 95], rotation: [0, 90], spacing: [0, 60], symmetry: [3, 8], lineWidth: [0.6, 4], complexity: [20, 90], density: [20, 80], repetition: [3, 14], randomness: [0, 90], shapeCount: [30, 160] },

  create(env) {
    const { ctx, w, h, unit, params, rng } = env;
    const variant = env.settings.variant;
    const baseRot = (params.rotation / 180) * Math.PI;
    const lw = params.lineWidth * unit * 1.5;
    const fillP = norm(params, 'density');
    const rnd = norm(params, 'randomness');
    const layers = 1 + Math.round(norm(params, 'complexity') * 7);

    if (variant === 'tunnel') {
      const count = params.shapeCount;
      const sides = Math.max(3, Math.round(params.symmetry));
      const step = baseRot / 12 + 0.035;
      const centers = 1 + (rnd > 0.6 ? 1 : 0);
      const cx = w / 2;
      const cy = h / 2;
      return timeSketch(env, (t) => {
        ctx.save();
        ctx.lineJoin = 'round';
        for (let c = 0; c < centers; c++) {
          const ox = c === 0 ? 0 : (w * 0.18) * (c % 2 ? 1 : -1);
          const R = Math.hypot(w, h) * 0.55 * (params.shapeSize / 100) * (c === 0 ? 1 : 0.5);
          for (let i = 0; i < count; i++) {
            const k = i / count;
            const r = R * Math.pow(1 - k, 1.15 + norm(params, 'complexity'));
            if (r < 0.5 * unit) break;
            const rot = i * step + t * 0.25 * (1 + k);
            polygonPath(ctx, cx + ox, cy, r, sides, rot);
            const col = env.cyclicRamp.css((k * 2 + t * 0.05) % 1, 1);
            if (i % 3 === 0 && fillP > 0.05) {
              ctx.globalAlpha = fillP * 0.18;
              ctx.fillStyle = col;
              ctx.fill();
            }
            ctx.globalAlpha = 0.35 + 0.65 * (1 - k);
            ctx.strokeStyle = col;
            ctx.lineWidth = lw * (0.4 + (1 - k));
            ctx.stroke();
          }
        }
        ctx.restore();
      });
    }

    if (variant === 'truchet') {
      const cols = Math.max(3, Math.round(params.repetition * 2.5));
      const cell = w / cols;
      const rows = Math.ceil(h / cell);
      const tiles: { o: number; phase: number; kind: number }[] = [];
      for (let i = 0; i < cols * rows; i++) {
        tiles.push({ o: rng.int(0, 1), phase: rng.random(), kind: rng.random() < rnd * 0.4 ? 1 : 0 });
      }
      const gap = norm(params, 'spacing') * 0.3;
      const strands = 1 + Math.round(norm(params, 'complexity') * 3);
      return timeSketch(env, (t) => {
        ctx.save();
        ctx.lineCap = 'round';
        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < cols; i++) {
            const tile = tiles[j * cols + i];
            const x = i * cell;
            const y = j * cell;
            const ct = ((i / cols + j / rows) * 0.6 + t * 0.04) % 1;
            const col = env.cyclicRamp.css(ct, 1);
            // brief flip animation for each tile, staggered by phase
            const cyc = (t * 0.15 + tile.phase) % 1;
            const flip = t > 0 && cyc > 0.92 ? ((cyc - 0.92) / 0.08) : 0;
            ctx.save();
            ctx.translate(x + cell / 2, y + cell / 2);
            ctx.rotate((tile.o + flip) * (Math.PI / 2));
            if (fillP > 0.5 && (i + j) % 2 === 0) {
              ctx.fillStyle = rgba(env.colors[2] ?? env.colors[0], (fillP - 0.5) * 0.25);
              ctx.fillRect(-cell / 2, -cell / 2, cell, cell);
            }
            ctx.strokeStyle = col;
            ctx.lineWidth = lw * 1.5;
            const half = cell / 2;
            for (let s = 0; s < strands; s++) {
              const rr = half * (strands === 1 ? 1 : lerp(1 - gap - 0.35, 1 + gap * 0.2, s / (strands - 1)));
              if (tile.kind === 0) {
                ctx.beginPath();
                ctx.arc(-half, -half, rr, 0, Math.PI / 2);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(half, half, rr, Math.PI, Math.PI * 1.5);
                ctx.stroke();
              } else {
                const off = (s - (strands - 1) / 2) * (cell / (strands + 1)) * 0.8;
                ctx.beginPath();
                ctx.moveTo(-half, off);
                ctx.lineTo(half, off);
                ctx.moveTo(off, -half);
                ctx.lineTo(off, half);
                ctx.stroke();
              }
            }
            ctx.restore();
          }
        }
        ctx.restore();
      });
    }

    if (variant === 'radial') {
      const rings = Math.max(2, Math.round(params.repetition));
      const sym = Math.max(2, Math.round(params.symmetry));
      const R = Math.min(w, h) * 0.48;
      const items: { ring: number; idx: number; n: number; sides: number; filled: boolean; color: string; size: number; spin: number }[] = [];
      for (let r = 1; r <= rings; r++) {
        const n = sym * r;
        const sides = rng.random() < rnd ? rng.int(3, 8) : Math.max(3, sym % 9 || 6);
        const filled = rng.random() < fillP;
        const color = env.ramp.css(r / rings, 1);
        const size = lerp(0.3, 1.1, params.shapeSize / 100) * rng.range(0.8, 1.2);
        const spin = rng.sign() * rng.range(0.2, 1);
        for (let i = 0; i < n; i++) items.push({ ring: r, idx: i, n, sides, filled, color, size, spin });
      }
      const gapF = lerp(1, 0.55, norm(params, 'spacing'));
      return timeSketch(env, (t) => {
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.lineJoin = 'round';
        for (const it of items) {
          const rr = (it.ring / rings) * R;
          const a = (it.idx / it.n) * TAU + baseRot * (it.ring % 2 ? 1 : -1) + t * 0.15 * it.spin / it.ring;
          const x = Math.cos(a) * rr;
          const y = Math.sin(a) * rr;
          const sz = ((TAU * rr) / it.n) * 0.5 * it.size * gapF;
          for (let l = 0; l < Math.min(layers, 4); l++) {
            polygonPath(ctx, x, y, sz * (1 - l * 0.22), it.sides, a + baseRot + l * 0.3 + t * 0.6 * it.spin);
            if (it.filled && l === 0) {
              ctx.globalAlpha = 0.85;
              ctx.fillStyle = it.color;
              ctx.fill();
            } else {
              ctx.globalAlpha = 0.9;
              ctx.strokeStyle = it.color;
              ctx.lineWidth = lw;
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      });
    }

    // ---- Grid (default) ----
    const cols = Math.max(1, Math.round(params.repetition));
    const cellW = w / cols;
    const rows = Math.max(1, Math.round(h / cellW));
    const cellH = h / rows;
    const cell = Math.min(cellW, cellH);
    const gap = norm(params, 'spacing') * 0.35;
    interface Cell { sides: number; rot: number; colorIdx: number; spin: number; filled: boolean[]; scale: number }
    const cells: Cell[] = [];
    for (let i = 0; i < cols * rows; i++) {
      const sides = rng.random() < rnd ? rng.pick([3, 4, 5, 6, 8, 0]) : Math.max(3, Math.round(params.symmetry));
      cells.push({
        sides,
        rot: rng.random() < rnd ? rng.range(0, TAU) : 0,
        colorIdx: rng.int(0, env.colors.length - 1),
        spin: rng.sign() * rng.range(0.4, 1.2),
        filled: Array.from({ length: layers }, () => rng.random() < fillP),
        scale: 1 - rng.random() * rnd * 0.4,
      });
    }
    return timeSketch(env, (t) => {
      ctx.save();
      ctx.lineJoin = 'round';
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const c = cells[j * cols + i];
          const cx = (i + 0.5) * cellW;
          const cy = (j + 0.5) * cellH;
          const R = cell * 0.5 * (1 - gap) * (params.shapeSize / 100) * 1.25 * c.scale;
          for (let l = 0; l < layers; l++) {
            const k = l / layers;
            const r = R * (1 - k * 0.85);
            const rot = baseRot * (l + 1) + c.rot + t * 0.4 * c.spin * (l + 1) * 0.5;
            const color = env.colors[(c.colorIdx + l) % env.colors.length];
            polygonPath(ctx, cx, cy, r, c.sides, rot);
            if (c.filled[l]) {
              ctx.globalAlpha = 0.9;
              ctx.fillStyle = color;
              ctx.fill();
            } else {
              ctx.globalAlpha = 0.95;
              ctx.strokeStyle = color;
              ctx.lineWidth = lw;
              ctx.stroke();
            }
          }
        }
      }
      ctx.restore();
    });
  },
};
