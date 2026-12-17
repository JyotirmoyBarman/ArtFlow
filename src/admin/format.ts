// Formatting helpers for the admin dashboard.

const nf = new Intl.NumberFormat('en');
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

export function num(n: number): string {
  return n >= 100_000 ? compact.format(n) : nf.format(n);
}

export function pct(part: number, whole: number): string {
  if (!whole) return '0%';
  const p = (part / whole) * 100;
  return `${p < 10 && p > 0 ? p.toFixed(1) : Math.round(p)}%`;
}

let regionNames: Intl.DisplayNames | null = null;
try {
  regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
} catch {
  regionNames = null;
}

export function countryName(code: string, fallback?: string): string {
  if (!code || code === 'XX') return 'Unknown';
  try {
    return regionNames?.of(code) ?? fallback ?? code;
  } catch {
    return fallback ?? code;
  }
}

/** Regional-indicator flag emoji for a two-letter country code. */
export function flag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return '🌐';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function timeAgo(t: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} d ago`;
}

export function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function longDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export const EVENT_LABELS: Record<string, string> = {
  generate: 'Artworks generated',
  randomize: 'Randomize clicks',
  export: 'PNG downloads',
  save: 'Saved to gallery',
  share: 'Share links copied',
};

export const PAGE_LABELS: Record<string, string> = {
  '/create': 'Create',
  '/explore': 'Explore',
  '/gallery': 'My Gallery',
  '/settings': 'Settings',
};
