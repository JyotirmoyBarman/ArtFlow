// Colour math: conversions, mixing and gradient ramps.

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number; // 0–360
  s: number; // 0–100
  l: number; // 0–100
}

export function clamp(v: number, min = 0, max = 1): number {
  return v < min ? min : v > max ? max : v;
}

export function hexToRgb(hex: string): RGB {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return { r: 0, g: 0, b: 0 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const to = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

export function isValidHex(hex: string): boolean {
  return /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex.trim());
}

export function normalizeHex(hex: string): string {
  return rgbToHex(hexToRgb(hex));
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  h = ((h % 360) + 360) % 360;
  s = clamp(s / 100);
  l = clamp(l / 100);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

export function hslToHex(h: number, s: number, l: number): string {
  return rgbToHex(hslToRgb({ h, s, l }));
}

export function hexToHsl(hex: string): HSL {
  return rgbToHsl(hexToRgb(hex));
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
}

export function mixHex(a: string, b: string, t: number): string {
  return rgbToHex(mixRgb(hexToRgb(a), hexToRgb(b), t));
}

export function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r | 0},${g | 0},${b | 0},${clamp(alpha).toFixed(3)})`;
}

export function rgbaFromRgb(c: RGB, alpha: number): string {
  return `rgba(${c.r | 0},${c.g | 0},${c.b | 0},${clamp(alpha).toFixed(3)})`;
}

/** Relative luminance 0–1. */
export function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const f = (v: number) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function isDark(hex: string): boolean {
  return luminance(hex) < 0.2;
}

export function adjustLightness(hex: string, delta: number): string {
  const hsl = hexToHsl(hex);
  return hslToHex(hsl.h, hsl.s, clamp(hsl.l + delta, 0, 100));
}

/**
 * A pre-computed colour lookup table through a list of stops. Sampling is
 * O(1), which matters for per-pixel generators.
 */
export class ColorRamp {
  readonly size: number;
  readonly lut: Uint8ClampedArray;

  constructor(stops: string[], size = 1024, cyclic = false) {
    this.size = size;
    this.lut = new Uint8ClampedArray(size * 3);
    const cols = stops.map(hexToRgb);
    if (cyclic) cols.push(cols[0]);
    const segs = Math.max(1, cols.length - 1);
    for (let i = 0; i < size; i++) {
      const t = i / (size - 1);
      const f = t * segs;
      const idx = Math.min(segs - 1, Math.floor(f));
      let local = f - idx;
      // smoothstep inside each segment for silkier blends
      local = local * local * (3 - 2 * local);
      const a = cols[idx];
      const b = cols[Math.min(cols.length - 1, idx + 1)];
      this.lut[i * 3] = a.r + (b.r - a.r) * local;
      this.lut[i * 3 + 1] = a.g + (b.g - a.g) * local;
      this.lut[i * 3 + 2] = a.b + (b.b - a.b) * local;
    }
  }

  /** Index into the LUT for t in [0,1] (clamped). */
  index(t: number): number {
    const i = (t <= 0 ? 0 : t >= 1 ? this.size - 1 : (t * (this.size - 1)) | 0) * 3;
    return i;
  }

  /** Index for t wrapping around (for cyclic palettes). */
  wrapIndex(t: number): number {
    t = t - Math.floor(t);
    return ((t * (this.size - 1)) | 0) * 3;
  }

  rgb(t: number): RGB {
    const i = this.index(t);
    return { r: this.lut[i], g: this.lut[i + 1], b: this.lut[i + 2] };
  }

  css(t: number, alpha = 1): string {
    const i = this.index(t);
    return `rgba(${this.lut[i]},${this.lut[i + 1]},${this.lut[i + 2]},${alpha})`;
  }

  hex(t: number): string {
    return rgbToHex(this.rgb(t));
  }
}
