// F. KALEIDOSCOPE — content painted into one wedge, then rotated and mirrored.

import type { ArtGenerator } from './types';
import { TAU, lerp, norm, paintBackground, pickInk } from './helpers';
import { rgba } from '@/utils/color';

type Prim =
  | { kind: 'circle'; r: number; a: number; size: number; color: string; filled: boolean; phase: number }
  | { kind: 'shard'; pts: [number, number][]; color: string; phase: number }
  | { kind: 'petal'; r0: number; r1: number; a: number; width: number; color: string; phase: number }
  | { kind: 'arc'; r: number; a0: number; a1: number; color: string; phase: number }
  | { kind: 'dots'; r: number; n: number; size: number; color: string; phase: number };

export const kaleidoscope: ArtGenerator = {
  id: 'kaleidoscope',
  name: 'Kaleidoscope',
  short: 'Kaleido',
  description: 'Mirrored radial symmetry — mandalas, crystalline shards and blooming florals.',
  category: 'Symmetry',
  icon: 'Flower2',
  animated: true,
  motion: 'The mirror chamber turns and breathes',
  variants: [
    { id: 'mandala', name: 'Mandala', description: 'Ordered rings of ornament' },
    { id: 'crystal', name: 'Crystal', description: 'Translucent faceted shards' },
    { id: 'floral', name: 'Floral', description: 'Layered blooming petals' },
  ],
  uses: ['symmetry', 'shapeCount', 'shapeSize', 'rotation', 'lineWidth', 'complexity', 'density', 'repetition', 'randomness', 'movement'],
  defaults: { symmetry: 8, shapeCount: 40, shapeSize: 50, rotation: 0, lineWidth: 1.2, complexity: 50, density: 60, repetition: 7, randomness: 40, movement: 40 },
  ranges: { symmetry: [5, 16], shapeCount: [20, 90], shapeSize: [30, 80], rotation: [0, 360], lineWidth: [0.5, 2.5], complexity: [20, 90], density: [30, 90], repetition: [4, 12], randomness: [10, 80], movement: [20, 70] },

  create(env) {
    const { ctx, w, h, unit, params, rng } = env;
    const variant = env.settings.variant;
    const sym = Math.max(2, Math.round(params.symmetry));
    const segs = sym * 2;
    const wedge = TAU / segs;
    const R = Math.hypot(w, h) * 0.5;
    const Rc = Math.min(w, h) * 0.5;
    const count = Math.round(lerp(6, 120, (params.shapeCount - 3) / 297));
    const rings = Math.max(2, Math.round(params.repetition));
    const sizeF = lerp(0.4, 1.8, params.shapeSize / 100);
    const rnd = norm(params, 'randomness');
    const alpha = lerp(0.3, 0.95, norm(params, 'density'));
    const lw = params.lineWidth * unit * 1.4;
    const prims: Prim[] = [];

    for (let i = 0; i < count; i++) {
      const phase = rng.range(0, TAU);
      const color = pickInk(env);
      if (variant === 'crystal') {
        const r0 = rng.range(0, R * 0.9);
        const a0 = rng.range(0, wedge);
        const k = rng.int(3, 3 + Math.round(norm(params, 'complexity') * 3));
        const pts: [number, number][] = [];
        for (let j = 0; j < k; j++) {
          pts.push([Math.max(0, r0 + rng.gaussian(0, Rc * 0.12 * sizeF)), a0 + rng.gaussian(0, wedge * 0.4)]);
        }
        prims.push({ kind: 'shard', pts, color, phase });
      } else if (variant === 'floral') {
        const ring = rng.int(0, rings - 1);
        const r0 = (ring / rings) * Rc * 0.95;
        prims.push({ kind: 'petal', r0, r1: r0 + Rc * rng.range(0.12, 0.35) * sizeF, a: rng.range(0, wedge) * rnd + wedge * 0.5 * (1 - rnd), width: rng.range(0.15, 0.5) * sizeF, color, phase });
        if (rng.random() < 0.35) prims.push({ kind: 'dots', r: r0 + rng.range(0, Rc * 0.2), n: rng.int(2, 6), size: rng.range(1.5, 5) * unit * sizeF, color: pickInk(env), phase });
      } else {
        // mandala: snap radii to rings for order; randomness frees them
        const ring = rng.int(1, rings);
        const snapped = (ring / rings) * Rc * 0.98;
        const r = lerp(snapped, rng.range(0, Rc), rnd * 0.5);
        const pick = rng.random();
        if (pick < 0.35) prims.push({ kind: 'circle', r, a: rng.range(0, wedge), size: rng.range(3, 22) * unit * sizeF, color, filled: rng.random() < alpha, phase });
        else if (pick < 0.6) prims.push({ kind: 'arc', r, a0: rng.range(0, wedge * 0.5), a1: rng.range(wedge * 0.5, wedge), color, phase });
        else if (pick < 0.85) prims.push({ kind: 'dots', r, n: rng.int(2, 8), size: rng.range(1, 5) * unit * sizeF, color, phase });
        else prims.push({ kind: 'petal', r0: r * 0.7, r1: r, a: wedge / 2, width: rng.range(0.2, 0.6), color, phase });
      }
    }
    const baseRot = (params.rotation / 180) * Math.PI;
    const mv = norm(params, 'movement');

    const drawWedge = (t: number) => {
      for (const p of prims) {
        const breathe = Math.sin(t * 0.6 + p.phase) * mv;
        switch (p.kind) {
          case 'circle': {
            const r = p.r * (1 + breathe * 0.06);
            const x = Math.cos(p.a) * r;
            const y = Math.sin(p.a) * r;
            ctx.beginPath();
            ctx.arc(x, y, p.size * (1 + breathe * 0.2), 0, TAU);
            if (p.filled) {
              ctx.fillStyle = rgba(p.color, alpha);
              ctx.fill();
            } else {
              ctx.strokeStyle = rgba(p.color, alpha);
              ctx.lineWidth = lw;
              ctx.stroke();
            }
            break;
          }
          case 'arc': {
            ctx.beginPath();
            ctx.arc(0, 0, p.r * (1 + breathe * 0.04), p.a0, p.a1);
            ctx.strokeStyle = rgba(p.color, alpha);
            ctx.lineWidth = lw * 1.5;
            ctx.stroke();
            break;
          }
          case 'dots': {
            ctx.fillStyle = rgba(p.color, alpha);
            for (let k = 0; k < p.n; k++) {
              const a = ((k + 0.5) / p.n) * wedge;
              const r = p.r * (1 + breathe * 0.05);
              ctx.beginPath();
              ctx.arc(Math.cos(a) * r, Math.sin(a) * r, p.size, 0, TAU);
              ctx.fill();
            }
            break;
          }
          case 'petal': {
            const a = p.a + breathe * 0.1;
            const r0 = p.r0;
            const r1 = p.r1 * (1 + breathe * 0.05);
            const mid = (r0 + r1) / 2;
            const wa = p.width * wedge * 1.5;
            const ax = Math.cos(a);
            const ay = Math.sin(a);
            const g = ctx.createLinearGradient(ax * r0, ay * r0, ax * r1, ay * r1);
            g.addColorStop(0, rgba(p.color, alpha * 0.15));
            g.addColorStop(1, rgba(p.color, alpha));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(ax * r0, ay * r0);
            ctx.quadraticCurveTo(Math.cos(a - wa) * mid, Math.sin(a - wa) * mid, ax * r1, ay * r1);
            ctx.quadraticCurveTo(Math.cos(a + wa) * mid, Math.sin(a + wa) * mid, ax * r0, ay * r0);
            ctx.fill();
            ctx.strokeStyle = rgba(p.color, Math.min(1, alpha + 0.2));
            ctx.lineWidth = lw * 0.6;
            ctx.stroke();
            break;
          }
          case 'shard': {
            ctx.beginPath();
            p.pts.forEach(([r, a], k) => {
              const rr = r * (1 + breathe * 0.05);
              const aa = a + breathe * 0.04;
              if (k === 0) ctx.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
              else ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
            });
            ctx.closePath();
            ctx.fillStyle = rgba(p.color, alpha * 0.35);
            ctx.fill();
            ctx.strokeStyle = rgba(p.color, Math.min(1, alpha + 0.1));
            ctx.lineWidth = lw * 0.7;
            ctx.stroke();
            break;
          }
        }
      }
    };

    const draw = (t: number) => {
      paintBackground(env);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(baseRot + t * 0.05 * (0.3 + mv));
      if (variant === 'crystal') ctx.globalCompositeOperation = 'screen';
      ctx.lineJoin = 'round';
      for (let i = 0; i < segs; i++) {
        ctx.save();
        if (i % 2 === 0) {
          ctx.rotate(i * wedge);
        } else {
          ctx.rotate((i + 1) * wedge);
          ctx.scale(1, -1);
        }
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, R * 1.05, -0.002, wedge + 0.002);
        ctx.closePath();
        ctx.clip();
        drawWedge(t);
        ctx.restore();
      }
      // central jewel
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Rc * 0.12);
      g.addColorStop(0, rgba(env.colors[2] ?? env.colors[0], 0.9 * alpha));
      g.addColorStop(1, rgba(env.colors[2] ?? env.colors[0], 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, Rc * 0.12, 0, TAU);
      ctx.fill();
      ctx.restore();
    };

    return { render: () => draw(0), frame: (t) => draw(t) };
  },
};
