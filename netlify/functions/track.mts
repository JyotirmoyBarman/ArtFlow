// POST /api/track — receives batched page views and app events from the site.
//
// The body is sent as text/plain JSON (so cross-origin beacons from the GitHub
// Pages copy need no CORS preflight). The visitor's country and city come from
// Netlify's edge geolocation; the IP address itself is never stored.

import type { Config, Context } from '@netlify/functions';
import {
  analyticsStore,
  browserFromUA,
  bump,
  bumpApi,
  isBot,
  botName,
  json,
  pushRecent,
  updateDay,
  utcDate,
  type RecentVisit,
} from '../lib/analytics.ts';

const EVENTS = new Set(['generate', 'randomize', 'export', 'save', 'share']);
const DEVICES = new Set(['desktop', 'tablet', 'mobile']);
const MAX_ITEMS = 50;

interface PageItem {
  k: 'pv';
  p?: unknown;
  r?: unknown;
  nv?: unknown;
  ns?: unknown;
  d?: unknown;
}
interface EventItem {
  k: 'ev';
  n?: unknown;
}
type Item = PageItem | EventItem;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
};

function cleanPath(p: unknown): string {
  if (typeof p !== 'string') return '/';
  const s = p.toLowerCase().slice(0, 40);
  return /^\/[a-z0-9/_-]*$/.test(s) ? s : '(other)';
}

function cleanHost(h: unknown): string {
  if (typeof h !== 'string') return '(unknown)';
  const s = h.toLowerCase().slice(0, 80);
  return /^[a-z0-9.-]+(:\d+)?$/.test(s) ? s : '(unknown)';
}

export default async (req: Request, context: Context): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

  const store = analyticsStore(context);
  const today = utcDate();
  const ua = req.headers.get('user-agent') ?? '';

  let body: { host?: unknown; items?: unknown; bot?: unknown };
  try {
    const text = await req.text();
    if (text.length > 20_000) throw new Error('too large');
    body = JSON.parse(text);
    if (!Array.isArray(body.items)) throw new Error('no items');
  } catch {
    await updateDay(store, today, (d) => bumpApi(d, '/api/track', false));
    return json({ ok: false, error: 'bad request' }, 400, CORS);
  }

  // Crawlers and automated browsers (flagged by user agent, or by the page itself when
  // navigator.webdriver is set) are recorded separately so the dashboard can filter them.
  const automated = body.bot === 1;
  const bot = automated || isBot(ua);

  const items = (body.items as Item[]).slice(0, MAX_ITEMS).filter((i) => i && typeof i === 'object');
  const host = cleanHost(body.host);
  const cc = (context.geo?.country?.code ?? 'XX').toUpperCase().slice(0, 2);
  const countryName = context.geo?.country?.name ?? 'Unknown';
  const city = (context.geo?.city ?? '').slice(0, 60);
  const browser = bot ? botName(ua, automated) : browserFromUA(ua);
  const now = Date.now();
  const hour = new Date(now).getUTCHours();

  // Built once, outside the update callback (which re-runs if a write has to retry).
  const recent: RecentVisit[] = items
    .filter((it): it is PageItem => it.k === 'pv')
    .map((it) => ({
      t: now,
      cc,
      country: countryName,
      city,
      path: cleanPath(it.p),
      device: typeof it.d === 'string' && DEVICES.has(it.d) ? it.d : 'desktop',
      browser,
      host,
      ...(bot ? { bot: true } : {}),
    }));

  const ok = await updateDay(store, today, (day) => {
    bumpApi(day, '/api/track', true);
    const d = bot ? day.bots : day;
    for (const it of items) {
      if (it.k === 'pv') {
        const path = cleanPath(it.p);
        const device = typeof it.d === 'string' && DEVICES.has(it.d) ? it.d : 'desktop';
        const newVisitor = it.nv === 1;
        d.pageviews += 1;
        d.hours[hour] += 1;
        if (newVisitor) d.visitors += 1;
        if (it.ns === 1) d.sessions += 1;
        const c = d.countries[cc] ?? { name: countryName, views: 0, visitors: 0 };
        c.views += 1;
        if (newVisitor) c.visitors += 1;
        d.countries[cc] = c;
        if (city) bump(d.cities, `${city}, ${cc}`);
        bump(d.pages, path);
        bump(d.hosts, host);
        if (it.ns === 1) {
          bump(d.devices, device);
          bump(d.browsers, browser);
          const ref = typeof it.r === 'string' && it.r ? cleanHost(it.r) : 'Direct';
          bump(d.referrers, ref);
        }
      } else if (it.k === 'ev' && typeof it.n === 'string' && EVENTS.has(it.n)) {
        bump(d.events, it.n);
      }
    }
  });

  if (recent.length) await pushRecent(store, recent.slice(-5)).catch(() => false);

  return json({ ok }, ok ? 200 : 503, CORS);
};

export const config: Config = {
  path: '/api/track',
  method: ['POST', 'OPTIONS'],
};
