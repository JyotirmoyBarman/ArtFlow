// Shared analytics storage for the Netlify functions.
//
// Data lives in Netlify Blobs as JSON aggregates per UTC day ("day/2026-12-17", sharded while live)
// plus a small ring buffer of recent visits. No IP addresses or user identifiers
// are stored: only counts by country, page, referrer, device and so on.
//
// Writes are read-modify-write with ETag-conditional sets, retried on conflict,
// so concurrent requests never overwrite each other's counts.

import { getStore, type Store } from '@netlify/blobs';
import type { Context } from '@netlify/functions';

export type Counter = Record<string, number>;

export interface CountryStat {
  name: string;
  views: number;
  visitors: number;
}

export interface ApiStat {
  count: number;
  errors: number;
}

/** Visit counts for one audience (people, or bots). */
export interface Traffic {
  pageviews: number;
  visitors: number;
  sessions: number;
  /** Page views by UTC hour (24 slots). */
  hours: number[];
  countries: Record<string, CountryStat>;
  cities: Counter;
  pages: Counter;
  referrers: Counter;
  devices: Counter;
  /** Browser names for people; crawler names (Googlebot, …) for bots. */
  browsers: Counter;
  hosts: Counter;
  events: Counter;
}

/** One UTC day: human traffic at the top level, bot traffic kept apart in `bots`. */
export interface DayStats extends Traffic {
  date: string;
  api: Record<string, ApiStat>;
  bots: Traffic;
}

export interface RecentVisit {
  t: number;
  cc: string;
  country: string;
  city: string;
  path: string;
  device: string;
  browser: string;
  host: string;
  /** Set when the visit came from a crawler or automated browser. */
  bot?: boolean;
}

/** Cap on distinct keys kept per breakdown; the long tail folds into "Other". */
const MAX_KEYS = 150;
const RECENT_MAX = 50;
export const OTHER = 'Other';

export function emptyTraffic(): Traffic {
  return {
    pageviews: 0,
    visitors: 0,
    sessions: 0,
    hours: Array.from({ length: 24 }, () => 0),
    countries: {},
    cities: {},
    pages: {},
    referrers: {},
    devices: {},
    browsers: {},
    hosts: {},
    events: {},
  };
}

export function emptyDay(date: string): DayStats {
  return { date, ...emptyTraffic(), api: {}, bots: emptyTraffic() };
}

function normalizeTraffic<T extends Traffic>(raw: Partial<T> | undefined, base: T): T {
  const t = { ...base, ...(raw ?? {}) } as T;
  if (!Array.isArray(t.hours) || t.hours.length !== 24) t.hours = base.hours;
  return t;
}

/** Fill in any fields missing from older stored records. */
function normalizeDay(raw: unknown, date: string): DayStats {
  const base = emptyDay(date);
  if (!raw || typeof raw !== 'object') return base;
  const d = normalizeTraffic(raw as Partial<DayStats>, base);
  d.bots = normalizeTraffic(d.bots, emptyTraffic());
  if (!d.api || typeof d.api !== 'object') d.api = {};
  return d;
}

/** Merged record for a finished day. */
export function dayKey(date: string): string {
  return `day/${date}`;
}

/** One of a live day's shards. */
function shardKey(date: string, shard: number): string {
  return `shard/${date}/${shard}`;
}

export function utcDate(ts = Date.now()): string {
  return new Date(ts).toISOString().slice(0, 10);
}

/** Production writes to the real store; previews and branch deploys get their own. */
export function analyticsStore(context: Context): Store {
  const ctx = context.deploy?.context;
  const name = !ctx || ctx === 'production' ? 'analytics' : 'analytics-preview';
  return getStore({ name, consistency: 'strong' });
}

export function bump(counter: Counter, key: string, by = 1): void {
  const k = key || '(none)';
  if (!(k in counter) && Object.keys(counter).length >= MAX_KEYS) {
    counter[OTHER] = (counter[OTHER] ?? 0) + by;
    return;
  }
  counter[k] = (counter[k] ?? 0) + by;
}

export function bumpApi(day: DayStats, endpoint: string, ok: boolean): void {
  const a = day.api[endpoint] ?? { count: 0, errors: 0 };
  a.count += 1;
  if (!ok) a.errors += 1;
  day.api[endpoint] = a;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Atomically update a JSON blob: read it with its ETag, apply `mutate`, and write
 * only if nobody else wrote in between. Retries with jitter on conflict.
 */
export async function updateJson<T>(
  store: Store,
  key: string,
  init: () => T,
  mutate: (value: T) => void,
  attempts = 8,
): Promise<boolean> {
  for (let i = 0; i < attempts; i++) {
    const cur = await store.getWithMetadata(key, { type: 'json' });
    const value: T = cur ? (cur.data as T) : init();
    mutate(value);
    const res = cur?.etag
      ? await store.setJSON(key, value, { onlyIfMatch: cur.etag })
      : await store.setJSON(key, value, { onlyIfNew: true });
    if (res.modified) return true;
    await sleep(20 + Math.random() * 60 * (i + 1));
  }
  return false;
}

/** Each day's counts are spread over a few shards so concurrent visits rarely collide. */
const SHARDS = 8;

export function updateDay(store: Store, date: string, mutate: (d: DayStats) => void): Promise<boolean> {
  const shard = Math.floor(Math.random() * SHARDS);
  return updateJson<DayStats>(
    store,
    shardKey(date, shard),
    () => emptyDay(date),
    (raw) => {
      const d = normalizeDay(raw, date);
      mutate(d);
      Object.assign(raw as object, d);
    },
  );
}

function addCounter(into: Counter, from: Counter): void {
  for (const [k, v] of Object.entries(from ?? {})) into[k] = (into[k] ?? 0) + v;
}

/** Add one audience's counts into another. */
export function mergeTrafficInto(into: Traffic, from: Traffic): void {
  into.pageviews += from.pageviews;
  into.visitors += from.visitors;
  into.sessions += from.sessions;
  from.hours.forEach((h, i) => (into.hours[i] += h));
  for (const [code, c] of Object.entries(from.countries)) {
    const t = into.countries[code] ?? { name: c.name, views: 0, visitors: 0 };
    t.views += c.views;
    t.visitors += c.visitors;
    into.countries[code] = t;
  }
  for (const k of ['cities', 'pages', 'referrers', 'devices', 'browsers', 'hosts', 'events'] as const) {
    addCounter(into[k], from[k]);
  }
}

/** Add one day's (or shard's) counts into another. */
export function mergeDayInto(into: DayStats, from: DayStats): void {
  mergeTrafficInto(into, from);
  mergeTrafficInto(into.bots, from.bots);
  for (const [ep, a] of Object.entries(from.api)) {
    const t = into.api[ep] ?? { count: 0, errors: 0 };
    t.count += a.count;
    t.errors += a.errors;
    into.api[ep] = t;
  }
}

export function pushRecent(store: Store, visits: RecentVisit[]): Promise<boolean> {
  return updateJson<{ visits: RecentVisit[] }>(
    store,
    'recent',
    () => ({ visits: [] }),
    (r) => {
      if (!Array.isArray(r.visits)) r.visits = [];
      r.visits = [...[...visits].reverse(), ...r.visits].slice(0, RECENT_MAX);
    },
  );
}

/** Run async tasks with bounded parallelism. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

/**
 * Read the merged stats for each date. A day is stored as shards ("shard/D/0".."/7")
 * while it is live; once a day is well over, its shards are compacted into a
 * single "day/D" record so long ranges stay quick to read.
 */
export async function readDays(store: Store, dates: string[]): Promise<DayStats[]> {
  const [merged, shards] = await Promise.all([store.list({ prefix: 'day/' }), store.list({ prefix: 'shard/' })]);
  const byDate = new Map<string, { merged: boolean; shards: string[] }>();
  const entry = (date: string) => {
    const e = byDate.get(date) ?? { merged: false, shards: [] };
    byDate.set(date, e);
    return e;
  };
  for (const b of merged.blobs) {
    const m = /^day\/(\d{4}-\d{2}-\d{2})$/.exec(b.key);
    if (m) entry(m[1]).merged = true;
  }
  for (const b of shards.blobs) {
    const m = /^shard\/(\d{4}-\d{2}-\d{2})\/\d+$/.exec(b.key);
    if (m) entry(m[1]).shards.push(b.key);
  }

  const compactBefore = utcDate(Date.now() - 2 * 3_600_000); // days that ended 2+ hours ago

  return mapLimit(dates, 6, async (date) => {
    const e = byDate.get(date);
    const day = emptyDay(date);
    if (!e) return day;
    const keys = [...(e.merged ? [dayKey(date)] : []), ...e.shards];
    const parts = await mapLimit(keys, 8, (k) => store.get(k, { type: 'json' }));
    for (const p of parts) if (p) mergeDayInto(day, normalizeDay(p, date));

    if (e.shards.length && date < compactBefore) {
      // Best effort: write the merged day, then drop the shards it now contains.
      try {
        await store.setJSON(dayKey(date), day);
        await Promise.all(e.shards.map((k) => store.delete(k)));
      } catch {
        /* try again on the next read */
      }
    }
    return day;
  });
}

export async function readRecent(store: Store): Promise<RecentVisit[]> {
  const r = (await store.get('recent', { type: 'json' })) as { visits?: RecentVisit[] } | null;
  return Array.isArray(r?.visits) ? r.visits : [];
}

// ---------------------------------------------------------------------------
// Request helpers

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export function browserFromUA(ua: string): string {
  if (!ua) return 'Unknown';
  if (/bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(ua)) return 'Bot';
  if (/edg\//i.test(ua)) return 'Edge';
  if (/opr\/|opera/i.test(ua)) return 'Opera';
  if (/samsungbrowser/i.test(ua)) return 'Samsung Internet';
  if (/firefox|fxios/i.test(ua)) return 'Firefox';
  if (/chrome|crios|chromium/i.test(ua)) return 'Chrome';
  if (/safari/i.test(ua)) return 'Safari';
  return 'Other';
}

const BOT_NAMES: [RegExp, string][] = [
  [/googlebot|google-inspectiontool|googleother|adsbot-google|mediapartners-google/i, 'Googlebot'],
  [/bingbot|bingpreview|msnbot/i, 'Bingbot'],
  [/yandex/i, 'YandexBot'],
  [/baiduspider/i, 'Baiduspider'],
  [/duckduckbot|duckassistbot/i, 'DuckDuckBot'],
  [/applebot/i, 'Applebot'],
  [/gptbot|chatgpt-user|oai-searchbot/i, 'OpenAI'],
  [/claudebot|claude-web|anthropic-ai/i, 'ClaudeBot'],
  [/perplexitybot/i, 'PerplexityBot'],
  [/ahrefsbot/i, 'AhrefsBot'],
  [/semrushbot/i, 'SemrushBot'],
  [/facebookexternalhit|meta-externalagent/i, 'Facebook'],
  [/twitterbot/i, 'Twitterbot'],
  [/linkedinbot/i, 'LinkedInBot'],
  [/slackbot/i, 'Slackbot'],
  [/discordbot/i, 'Discordbot'],
  [/whatsapp/i, 'WhatsApp'],
  [/telegrambot/i, 'TelegramBot'],
  [/lighthouse|pagespeed|chrome-lighthouse/i, 'Lighthouse'],
  [/headlesschrome|headless/i, 'Headless Chrome'],
  [/puppeteer|playwright|phantomjs|selenium/i, 'Automation'],
];

/** A readable name for a crawler or automated browser. */
export function botName(ua: string, automated = false): string {
  for (const [re, name] of BOT_NAMES) if (re.test(ua)) return name;
  if (/bot|crawl|spider|slurp/i.test(ua)) return 'Other crawler';
  return automated ? 'Automated browser' : 'Other crawler';
}

export function isBot(ua: string): boolean {
  return !ua || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|facebookexternalhit|meta-externalagent|embedly|preview|whatsapp|puppeteer|playwright|phantomjs|selenium/i.test(ua);
}
