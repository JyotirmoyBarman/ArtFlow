// Curated starting points. Each fully specifies generator, palette and parameters.

import type { ArtParams, ArtworkSettings, ColorSettings, GeneratorId, Preset, RenderSettings } from '@/types';
import { BASE_PARAMS } from '@/generators/params';
import { getGenerator } from '@/generators';
import { CURATED_PALETTES, paletteToColorSettings } from '@/palettes';

function pal(id: string, gradient: ColorSettings['gradient'] = 'radial'): ColorSettings {
  const p = CURATED_PALETTES.find((x) => x.id === id) ?? CURATED_PALETTES[0];
  return paletteToColorSettings(p, gradient);
}

function preset(
  id: string,
  name: string,
  description: string,
  tags: string[],
  generator: GeneratorId,
  variant: string,
  seed: string,
  colors: ColorSettings,
  params: Partial<ArtParams>,
  render: Partial<RenderSettings> = {},
): Preset {
  const settings: ArtworkSettings = {
    version: 1,
    generator,
    variant,
    seed,
    colors,
    params: { ...BASE_PARAMS, ...getGenerator(generator).defaults, ...params },
    render: { glow: 30, grain: 10, vignette: 35, ...render },
    aspect: '16:9',
  };
  return { id, name, description, tags, settings };
}

export const PRESETS: Preset[] = [
  preset('cosmic-dreams', 'Cosmic Dreams', 'A luminous spiral galaxy wrapped in stardust.', ['cosmic', 'particles'], 'particles', 'galaxy', 'COSMIC-DREAMS', pal('cosmic'), { particleCount: 4200, particleSize: 1.6, symmetry: 3, complexity: 55, randomness: 45, rotation: 18, spacing: 35, shapeSize: 85, density: 70 }, { glow: 55 }),
  preset('neon-geometry', 'Neon Geometry', 'Nested polygons glowing on a midnight grid.', ['geometric', 'neon'], 'geometric', 'grid', 'NEON-GEO', pal('neon-tokyo', 'diagonal'), { repetition: 8, symmetry: 6, complexity: 55, density: 18, randomness: 55, shapeSize: 82, lineWidth: 1.6, rotation: 12, spacing: 10 }, { glow: 60 }),
  preset('liquid-universe', 'Liquid Universe', 'Marbled ink folding into itself like a nebula.', ['liquid', 'organic'], 'liquid', 'marble', 'LIQUID-UNI', pal('cosmic'), { complexity: 18, randomness: 55, density: 80, detail: 45, repetition: 4 }, { glow: 25, vignette: 45 }),
  preset('digital-bloom', 'Digital Bloom', 'Layered petals unfolding in perfect symmetry.', ['kaleidoscope', 'floral'], 'kaleidoscope', 'floral', 'BLOOM-77', pal('rose'), { symmetry: 9, shapeCount: 70, shapeSize: 55, density: 75, repetition: 6, randomness: 25, movement: 40 }, { glow: 40 }),
  preset('fractal-garden', 'Fractal Garden', 'A Julia set grown into lush electric filaments.', ['fractal', 'julia'], 'fractal', 'julia', 'GARDEN-3', pal('forest'), { complexity: 35, detail: 55, repetition: 5, randomness: 30, density: 60, rotation: 25 }, { glow: 35 }),
  preset('ocean-waves', 'Ocean Waves', 'Ridgelines of swell under a deep-sea sky.', ['waves', 'calm'], 'waves', 'layers', 'OCEAN-9', pal('ocean', 'vertical'), { shapeCount: 70, shapeSize: 40, complexity: 40, spacing: 22, lineWidth: 1.3, density: 90, randomness: 35, detail: 70 }, { glow: 30 }),
  preset('electric-chaos', 'Electric Chaos', 'A strange attractor crackling with voltage.', ['attractor', 'chaos'], 'attractor', 'clifford', 'CHAOS-42', pal('electric', 'none'), { particleCount: 5000, complexity: 65, randomness: 80, density: 60, shapeSize: 85, repetition: 9 }, { glow: 50 }),
  preset('minimal-symmetry', 'Minimal Symmetry', 'Quiet rings of form on warm paper.', ['geometric', 'minimal'], 'geometric', 'radial', 'MINIMAL-1', pal('mono-ink', 'none'), { repetition: 5, symmetry: 6, shapeSize: 55, complexity: 20, density: 30, randomness: 10, lineWidth: 1.2, rotation: 0, spacing: 35 }, { glow: 0, grain: 22, vignette: 10 }),
  preset('organic-flow', 'Organic Flow', 'Hand-drawn currents in earthy terracotta.', ['flow', 'organic'], 'flow', 'curves', 'ORGANIC-5', pal('terra', 'diagonal'), { particleCount: 2600, lineWidth: 1.1, trailLength: 60, movement: 40, complexity: 30, randomness: 30, density: 75, detail: 35 }, { glow: 10, grain: 20 }),
  preset('abstract-galaxy', 'Abstract Galaxy', 'De Jong chaos spun into cosmic silk.', ['attractor', 'cosmic'], 'attractor', 'dejong', 'GALAXY-AB', pal('vapor', 'radial'), { particleCount: 4500, complexity: 50, randomness: 35, density: 55, shapeSize: 82, repetition: 5, rotation: 45 }, { glow: 45 }),
  preset('crystal-patterns', 'Crystal Patterns', 'Faceted shards refracting ice-cold light.', ['kaleidoscope', 'crystal'], 'kaleidoscope', 'crystal', 'CRYSTAL-8', pal('ice'), { symmetry: 8, shapeCount: 90, shapeSize: 60, complexity: 60, density: 70, randomness: 30 }, { glow: 50 }),
  preset('retro-grid', 'Retro Grid', 'A synthwave mesh bending through the night.', ['waves', 'retro'], 'waves', 'mesh', 'RETRO-84', pal('vapor', 'vertical'), { repetition: 9, shapeSize: 30, lineWidth: 1.4, complexity: 35, density: 90, detail: 70 }, { glow: 65, vignette: 50 }),
  preset('northern-lights', 'Northern Lights', 'Aurora curtains dancing above a frozen sea.', ['liquid', 'aurora'], 'liquid', 'aurora', 'NORTH-LT', pal('mint', 'vertical'), { shapeCount: 56, shapeSize: 70, complexity: 35, randomness: 55, density: 70, detail: 60 }, { glow: 45 }),
  preset('lost-archipelago', 'Lost Archipelago', 'Islands mapped by an imaginary cartographer.', ['topographic', 'map'], 'topographic', 'islands', 'ATLAS-12', pal('terra', 'none'), { complexity: 30, detail: 65, repetition: 9, lineWidth: 0.9, randomness: 35, density: 70, shapeSize: 70 }, { glow: 5, grain: 18 }),
  preset('mandelbrot-ember', 'Mandelbrot Ember', 'A deep zoom into the seahorse valley, on fire.', ['fractal', 'mandelbrot'], 'fractal', 'mandelbrot', 'EMBER-ZOOM', pal('ember', 'none'), { complexity: 70, detail: 65, repetition: 6, randomness: 20, density: 55 }, { glow: 40 }),
  preset('silk-vortex', 'Silk Vortex', 'Curl-noise currents glowing like spun silk.', ['flow', 'neon'], 'flow', 'curl', 'SILK-VX', pal('neon-tokyo'), { particleCount: 3500, lineWidth: 0.8, trailLength: 75, movement: 40, complexity: 30, density: 70, detail: 40 }, { glow: 50 }),
];

export function getPreset(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}
