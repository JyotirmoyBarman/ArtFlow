// Privacy-friendly visit tracking for the private /admin dashboard.
//
// Sends page views (one per route) and a few app events (generate, export, …)
// to the Netlify function at /api/track, batched. No cookies, no personal data:
// the only thing kept in the browser is the date of the last visit, used to
// count each visitor once per day. Tracking is off on localhost and for
// browsers where the site owner switched it off from the dashboard.

export type TrackEvent = 'generate' | 'randomize' | 'export' | 'save' | 'share';

const NETLIFY_SITE = 'https://artflow-studio.netlify.app';
const LAST_VISIT_KEY = 'artflow:lv';
const SESSION_KEY = 'artflow:ss';
export const NO_TRACK_KEY = 'artflow:notrack';
const FLUSH_MS = 8000;

type Item =
  | { k: 'pv'; p: string; r?: string; nv?: 1; ns?: 1; d: string }
  | { k: 'ev'; n: TrackEvent };

let queue: Item[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let lastPath = '';

function storageGet(s: Storage | undefined, k: string): string | null {
  try {
    return s?.getItem(k) ?? null;
  } catch {
    return null;
  }
}
function storageSet(s: Storage | undefined, k: string, v: string): void {
  try {
    s?.setItem(k, v);
  } catch {
    /* private mode */
  }
}

function enabled(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  if (h === 'localhost' || h === '127.0.0.1' || h === '' || h.endsWith('.local')) return false;
  if (window.location.protocol === 'file:') return false;
  return storageGet(window.localStorage, NO_TRACK_KEY) !== '1';
}

function endpoint(): string {
  // On Netlify the function is same-origin; other hosts (GitHub Pages) post to the Netlify site.
  return window.location.hostname.endsWith('.netlify.app') ? '/api/track' : `${NETLIFY_SITE}/api/track`;
}

function device(): string {
  const w = Math.min(window.screen?.width || window.innerWidth, window.screen?.height || window.innerHeight);
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  if (coarse && w < 600) return 'mobile';
  if (coarse) return 'tablet';
  return 'desktop';
}

function externalReferrer(): string | undefined {
  try {
    if (!document.referrer) return undefined;
    const host = new URL(document.referrer).hostname;
    return host && host !== window.location.hostname ? host : undefined;
  } catch {
    return undefined;
  }
}

function flush(useBeacon = false): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (!queue.length) return;
  // Automated browsers (Selenium, Puppeteer, Playwright…) report themselves so they're counted as bots.
  const bot = navigator.webdriver ? { bot: 1 } : {};
  const body = JSON.stringify({ host: window.location.host, items: queue.splice(0, 50), ...bot });
  const blob = new Blob([body], { type: 'text/plain' });
  if (useBeacon && navigator.sendBeacon?.(endpoint(), blob)) return;
  void fetch(endpoint(), { method: 'POST', body, headers: { 'content-type': 'text/plain' }, keepalive: true }).catch(
    () => undefined,
  );
}

function enqueue(item: Item, soon = false): void {
  if (!enabled()) return;
  queue.push(item);
  if (queue.length >= 40 || soon) {
    // Page views go out quickly so the "recent visits" feed is live.
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => flush(), soon ? 600 : 0);
  } else if (!timer) {
    timer = setTimeout(() => flush(), FLUSH_MS);
  }
}

export function trackPageview(path: string): void {
  if (path === lastPath) return;
  lastPath = path;
  const today = new Date().toISOString().slice(0, 10);
  const last = storageGet(window.localStorage, LAST_VISIT_KEY);
  const newVisitor = last !== today;
  if (newVisitor) storageSet(window.localStorage, LAST_VISIT_KEY, today);
  const newSession = !storageGet(window.sessionStorage, SESSION_KEY);
  if (newSession) storageSet(window.sessionStorage, SESSION_KEY, '1');
  enqueue(
    {
      k: 'pv',
      p: path,
      d: device(),
      ...(newVisitor ? { nv: 1 as const } : {}),
      ...(newSession ? { ns: 1 as const, r: externalReferrer() } : {}),
    },
    true,
  );
}

export function trackEvent(name: TrackEvent): void {
  enqueue({ k: 'ev', n: name });
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => flush(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush(true);
  });
}
