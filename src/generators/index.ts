import type { GeneratorId, ParamKey } from '@/types';
import type { ArtGenerator } from './types';
import { flow } from './flow';
import { geometric } from './geometric';
import { fractal } from './fractal';
import { particles } from './particles';
import { liquid } from './liquid';
import { kaleidoscope } from './kaleidoscope';
import { waves } from './waves';
import { topographic } from './topographic';
import { attractor } from './attractor';

export const GENERATORS: ArtGenerator[] = [flow, geometric, fractal, particles, liquid, kaleidoscope, waves, topographic, attractor];

export const GENERATOR_MAP: Record<GeneratorId, ArtGenerator> = Object.fromEntries(GENERATORS.map((g) => [g.id, g])) as Record<
  GeneratorId,
  ArtGenerator
>;

export function getGenerator(id: GeneratorId): ArtGenerator {
  return GENERATOR_MAP[id] ?? flow;
}

/** Parameters that actually affect the given generator + variant. */
export function usedParams(id: GeneratorId, variant: string): ParamKey[] {
  const g = getGenerator(id);
  return g.usesByVariant?.[variant] ?? g.uses;
}

export type { ArtGenerator } from './types';
