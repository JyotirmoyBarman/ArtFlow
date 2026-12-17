import type { ArtParams, ParamDefinition, ParamKey } from '@/types';

export const PARAM_DEFS: Record<ParamKey, ParamDefinition> = {
  shapeSize: { key: 'shapeSize', label: 'Shape Size', group: 'shapes', min: 5, max: 100, step: 1, unit: '%', tooltip: 'Overall scale of shapes and forms' },
  shapeCount: { key: 'shapeCount', label: 'Shape Count', group: 'shapes', min: 3, max: 300, step: 1, tooltip: 'How many shapes, layers or lines are drawn' },
  rotation: { key: 'rotation', label: 'Rotation', group: 'shapes', min: 0, max: 360, step: 1, unit: '°', tooltip: 'Base rotation / twist of the composition' },
  spacing: { key: 'spacing', label: 'Spacing', group: 'shapes', min: 0, max: 100, step: 1, tooltip: 'Gap between repeated elements' },
  symmetry: { key: 'symmetry', label: 'Symmetry', group: 'shapes', min: 2, max: 24, step: 1, tooltip: 'Number of radial segments, sides or arms' },
  lineWidth: { key: 'lineWidth', label: 'Line Thickness', group: 'shapes', min: 0.2, max: 12, step: 0.1, tooltip: 'Stroke weight of lines and outlines' },
  particleCount: { key: 'particleCount', label: 'Particle Count', group: 'particles', min: 100, max: 10000, step: 50, tooltip: 'Number of particles, lines or iterations' },
  particleSize: { key: 'particleSize', label: 'Particle Size', group: 'particles', min: 0.3, max: 12, step: 0.1, tooltip: 'Radius of each particle dot' },
  connectionDistance: { key: 'connectionDistance', label: 'Connection Distance', group: 'particles', min: 0, max: 220, step: 1, tooltip: 'How far apart particles can be and still link up' },
  movement: { key: 'movement', label: 'Movement', group: 'particles', min: 0, max: 100, step: 1, tooltip: 'Intensity of motion, step length or drift' },
  trailLength: { key: 'trailLength', label: 'Trail Length', group: 'particles', min: 0, max: 100, step: 1, tooltip: 'How long particle trails persist' },
  complexity: { key: 'complexity', label: 'Complexity', group: 'patterns', min: 0, max: 100, step: 1, tooltip: 'Structural intricacy: turbulence, depth, zoom' },
  density: { key: 'density', label: 'Density', group: 'patterns', min: 0, max: 100, step: 1, tooltip: 'Opacity / fill amount of the elements' },
  repetition: { key: 'repetition', label: 'Repetition', group: 'patterns', min: 1, max: 24, step: 1, tooltip: 'Grid size, rings, contour levels or colour cycles' },
  randomness: { key: 'randomness', label: 'Randomness', group: 'patterns', min: 0, max: 100, step: 1, tooltip: 'Chaos and variation between elements' },
  detail: { key: 'detail', label: 'Detail Level', group: 'patterns', min: 0, max: 100, step: 1, tooltip: 'Resolution of curves, iterations and noise octaves' },
};

export const PARAM_GROUPS: { id: ParamDefinition['group']; label: string }[] = [
  { id: 'shapes', label: 'Shapes' },
  { id: 'particles', label: 'Particles' },
  { id: 'patterns', label: 'Patterns' },
];

export const BASE_PARAMS: ArtParams = {
  shapeSize: 50,
  shapeCount: 60,
  rotation: 0,
  spacing: 30,
  symmetry: 8,
  lineWidth: 1.2,
  particleCount: 2500,
  particleSize: 2,
  connectionDistance: 90,
  movement: 50,
  trailLength: 50,
  complexity: 50,
  density: 60,
  repetition: 6,
  randomness: 40,
  detail: 60,
};
