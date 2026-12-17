// Admin API for the private /admin dashboard.
//
//   POST /api/admin/login  { password }  -> { token, expiresAt }
//   GET  /api/admin/stats?days=30        -> merged analytics (Bearer token)
//
// The password lives only in the site's ADMIN_PASSWORD environment variable.
// Tokens are HMAC-signed with ADMIN_SESSION_SECRET and the password, so changing
// either one signs every open session out.

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { Config, Context } from '@netlify/functions';
import {
  analyticsStore,
  bumpApi,
  json,
  readDays,
  readRecent,
  emptyDay,
  emptyTraffic,
  mergeDayInto,
  mergeTrafficInto,
  updateDay,
  utcDate,
  type Counter,
  type DayStats,
  type Traffic,
} from '../lib/analytics.ts';

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ALLOWED_RANGES = new Set([1, 7, 30, 90]);

function env(name: string): string {
  return (process.env[name] ?? '').trim();
}

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString('base64url');
}

function signingKey(): string {
  return `${env('ADMIN_SESSION_SECRET')}:${env('ADMIN_PASSWORD')}`;
}

function sign(payload: string): string {
  return createHmac('sha256', signingKey()).update(payload).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

function makeToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = b64url(JSON.stringify({ exp: expiresAt }));
  return { token: `${payload}.${sign(payload)}`, expiresAt };
}

function verifyToken(header: string | null): boolean {
  const token = header?.replace(/^Bearer\s+/i, '') ?? '';
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { exp: number };
    return typeof exp === 'number' && exp > Date.now();
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Merging day aggregates

function top(counter: Counter, n = 50): { key: string; count: number }[] {
  return Object.entries(counter)
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}

function rangeDates(days: number): string[] {
  const out: string[] = [];
  const now = Date.now();
  for (let i = days - 1; i >= 0; i--) out.push(utcDate(now - i * 86_400_000));
  return out;
}

/** Human traffic for a day, plus bot traffic when `withBots` is set. */
function visible(d: DayStats, withBots: boolean): Traffic {
  if (!withBots) return d;
  const t = emptyTraffic();
  mergeTrafficInto(t, d);
  mergeTrafficInto(t, d.bots);
  return t;
}

function merge(days: DayStats[], withBots: boolean) {
  const all = emptyDay('total');
  for (const d of days) mergeDayInto(all, d);
  const c = visible(all, withBots);
  const { countries, hours, pageviews, visitors, sessions } = c;

  const apiList = Object.entries(all.api)
    .map(([endpoint, s]) => ({ endpoint, ...s }))
    .sort((a, b) => b.count - a.count);

  return {
    totals: {
      pageviews,
      visitors,
      sessions,
      countries: Object.keys(countries).filter((k) => k !== 'XX').length,
      apiRequests: apiList.reduce((n, a) => n + a.count, 0),
      apiErrors: apiList.reduce((n, a) => n + a.errors, 0),
      events: Object.values(c.events).reduce((n, v) => n + v, 0),
    },
    daily: days.map((d) => {
      const v = visible(d, withBots);
      return {
        date: d.date,
        pageviews: v.pageviews,
        visitors: v.visitors,
        sessions: v.sessions,
        bots: d.bots.pageviews,
        api: Object.values(d.api).reduce((n, a) => n + a.count, 0),
      };
    }),
    hours,
    countries: Object.entries(countries)
      .map(([code, s]) => ({ code, ...s }))
      .sort((a, b) => b.visitors - a.visitors || b.views - a.views),
    cities: top(c.cities, 30),
    pages: top(c.pages),
    referrers: top(c.referrers),
    devices: top(c.devices),
    browsers: top(c.browsers),
    hosts: top(c.hosts),
    events: top(c.events),
    api: apiList,
    // Always reported, whether or not bots are included above.
    bots: {
      included: withBots,
      pageviews: all.bots.pageviews,
      agents: top(all.bots.browsers, 20),
      countries: Object.entries(all.bots.countries)
        .map(([code, s]) => ({ code, ...s }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 10),
    },
  };
}

// ---------------------------------------------------------------------------

export default async (req: Request, context: Context): Promise<Response> => {
  const store = analyticsStore(context);
  const url = new URL(req.url);
  const action = url.pathname.replace(/\/+$/, '').split('/').pop();
  const record = (endpoint: string, ok: boolean) =>
    updateDay(store, utcDate(), (d) => bumpApi(d, endpoint, ok)).catch(() => false);

  if (!env('ADMIN_PASSWORD') || !env('ADMIN_SESSION_SECRET')) {
    return json({ error: 'Admin access is not configured on this site.' }, 503);
  }

  if (action === 'login') {
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    let password = '';
    try {
      const body = (await req.json()) as { password?: unknown };
      password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
    } catch {
      /* fall through to the failure path */
    }
    if (!password || !safeEqual(password, env('ADMIN_PASSWORD'))) {
      await record('/api/admin/login', false);
      // Slow down guessing.
      await new Promise((r) => setTimeout(r, 1200));
      return json({ error: 'Wrong password' }, 401);
    }
    await record('/api/admin/login', true);
    return json(makeToken());
  }

  if (action === 'stats') {
    if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
    if (!verifyToken(req.headers.get('authorization'))) {
      await record('/api/admin/stats', false);
      return json({ error: 'Not signed in' }, 401);
    }
    const asked = Number(url.searchParams.get('days') ?? 30);
    const days = ALLOWED_RANGES.has(asked) ? asked : 30;
    const dates = rangeDates(days);
    const withBots = url.searchParams.get('bots') === 'include';
    const [dayStats, recent] = await Promise.all([readDays(store, dates), readRecent(store)]);
    await record('/api/admin/stats', true);
    return json({
      range: { days, from: dates[0], to: dates[dates.length - 1] },
      ...merge(dayStats, withBots),
      recent: withBots ? recent : recent.filter((v) => !v.bot),
      store: context.deploy?.context === 'production' || !context.deploy?.context ? 'production' : 'preview',
      generatedAt: new Date().toISOString(),
    });
  }

  return json({ error: 'Not found' }, 404);
};

export const config: Config = {
  path: ['/api/admin/login', '/api/admin/stats'],
};
