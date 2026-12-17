// Poetic artwork-name suggestions, deterministic per seed + style.

import type { GeneratorId } from '@/types';
import { Rng } from './random';

const ADJ = ['Velvet', 'Silent', 'Electric', 'Hidden', 'Golden', 'Liquid', 'Fractured', 'Luminous', 'Drifting', 'Infinite', 'Molten', 'Crystal', 'Lunar', 'Solar', 'Midnight', 'Ancient', 'Neon', 'Quiet', 'Feral', 'Gentle', 'Wandering', 'Radiant', 'Secret', 'Burning', 'Frozen', 'Celestial', 'Dreaming', 'Restless', 'Spectral', 'Iridescent'];

const NOUNS: Record<GeneratorId, string[]> = {
  flow: ['Currents', 'Drift', 'Tide', 'Breeze', 'Whispers', 'Rivers', 'Threads', 'Migration'],
  geometric: ['Lattice', 'Polygon', 'Matrix', 'Tessellation', 'Axiom', 'Grid', 'Cathedral', 'Theorem'],
  fractal: ['Recursion', 'Spiral', 'Fern', 'Coastline', 'Labyrinth', 'Filament', 'Abyss', 'Infinity'],
  particles: ['Constellation', 'Swarm', 'Nebula', 'Fireflies', 'Stardust', 'Galaxy', 'Orbit', 'Pollen'],
  liquid: ['Lagoon', 'Marble', 'Nectar', 'Aurora', 'Ink', 'Mercury', 'Bloom', 'Opal'],
  kaleidoscope: ['Mandala', 'Rosette', 'Prism', 'Bloom', 'Reliquary', 'Lotus', 'Chamber', 'Halo'],
  waves: ['Resonance', 'Harmonics', 'Echoes', 'Frequencies', 'Swell', 'Signal', 'Undertow', 'Ripples'],
  topographic: ['Terrain', 'Highlands', 'Contours', 'Archipelago', 'Valleys', 'Atlas', 'Elevation', 'Ridges'],
  attractor: ['Chaos', 'Attractor', 'Silk', 'Orbitals', 'Butterfly', 'Phantom', 'Vortex', 'Veil'],
};

export function suggestName(seed: string, generator: GeneratorId, salt = 0): string {
  const rng = new Rng(`${seed}:${generator}:${salt}`);
  const n = rng.pick(NOUNS[generator] ?? NOUNS.flow);
  const a = rng.pick(ADJ);
  const form = rng.int(0, 3);
  if (form === 0) return `${a} ${n}`;
  if (form === 1) return `${n} of the ${rng.pick(ADJ)} ${rng.pick(['Sea', 'Sky', 'Mind', 'Dawn', 'Void', 'Garden', 'Machine', 'Storm'])}`;
  if (form === 2) return `${a} ${n} No. ${rng.int(2, 99)}`;
  return `The ${a} ${n}`;
}
