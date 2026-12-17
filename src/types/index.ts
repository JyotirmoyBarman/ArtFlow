// Core ArtFlow type definitions.

export type GeneratorId =
  | 'flow'
  | 'geometric'
  | 'fractal'
  | 'particles'
  | 'liquid'
  | 'kaleidoscope'
  | 'waves'
  | 'topographic'
  | 'attractor';

export type GradientDirection = 'none' | 'vertical' | 'horizontal' | 'diagonal' | 'radial';

export type HarmonyMode =
  | 'random'
  | 'monochromatic'
  | 'complementary'
  | 'analogous'
  | 'triadic'
  | 'split'
  | 'pastel'
  | 'neon'
  | 'earth';

/** A colour palette: a background plus an ordered list of ink colours. */
export interface ColorPalette {
  id: string;
  name: string;
  background: string;
  /** colors[0] = primary, [1] = secondary, [2] = accent, rest are extras. */
  colors: string[];
  mode?: HarmonyMode | 'custom' | 'curated';
}

/** All numeric creative parameters. Each generator decides which it uses. */
export interface ArtParams {
  // Shapes
  shapeSize: number;
  shapeCount: number;
  rotation: number;
  spacing: number;
  symmetry: number;
  lineWidth: number;
  // Particles
  particleCount: number;
  particleSize: number;
  connectionDistance: number;
  movement: number;
  trailLength: number;
  // Patterns
  complexity: number;
  density: number;
  repetition: number;
  randomness: number;
  detail: number;
}

export type ParamKey = keyof ArtParams;

export interface ColorSettings {
  background: string;
  primary: string;
  secondary: string;
  accent: string;
  extras: string[];
  gradient: GradientDirection;
  paletteName: string;
}

export type QualityLevel = 'draft' | 'standard' | 'high';

export interface RenderSettings {
  /** 0–100 soft bloom. */
  glow: number;
  /** 0–100 film grain. */
  grain: number;
  /** 0–100 edge darkening. */
  vignette: number;
}

export type AspectId = '16:9' | '1:1' | '4:5' | '9:16' | '3:2' | '21:9';

/** A complete, reproducible description of one artwork. */
export interface ArtworkSettings {
  version: 1;
  generator: GeneratorId;
  variant: string;
  seed: string;
  colors: ColorSettings;
  params: ArtParams;
  render: RenderSettings;
  aspect: AspectId;
}

export interface GeneratorVariant {
  id: string;
  name: string;
  description: string;
}

export interface ParamDefinition {
  key: ParamKey;
  label: string;
  group: 'shapes' | 'particles' | 'patterns';
  min: number;
  max: number;
  step: number;
  unit?: string;
  tooltip: string;
}

/** Static metadata for one generator, used by the UI. */
export interface GeneratorMeta {
  id: GeneratorId;
  name: string;
  short: string;
  description: string;
  category: string;
  icon: string;
  variants: GeneratorVariant[];
  /** Parameters this generator responds to. Others are hidden in the UI. */
  uses: ParamKey[];
  /** Per-generator default parameters. */
  defaults: Partial<ArtParams>;
  /** Randomization ranges, as [min, max] for parameters that should be varied by Randomize. */
  ranges: Partial<Record<ParamKey, [number, number]>>;
  /** Whether the generator has a meaningful animated mode. */
  animated: boolean;
  /** Short label for what animation looks like. */
  motion: string;
}

export interface Preset {
  id: string;
  name: string;
  description: string;
  tags: string[];
  settings: ArtworkSettings;
}

export interface SavedArtwork {
  id: string;
  name: string;
  settings: ArtworkSettings;
  thumbnail: string;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface RecentArtwork {
  id: string;
  name: string;
  settings: ArtworkSettings;
  createdAt: number;
}

export type PageId = 'create' | 'explore' | 'gallery' | 'settings';

export interface ExportFormat {
  id: string;
  label: string;
  width: number;
  height: number;
  aspect: AspectId;
  group: 'Landscape' | 'Square' | 'Portrait';
}
