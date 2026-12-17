// Client for the admin functions (/api/admin/*), plus the stored session token.

export interface Ranked {
  key: string;
  count: number;
}

export interface Stats {
  range: { days: number; from: string; to: string };
  totals: {
    pageviews: number;
    visitors: number;
    sessions: number;
    countries: number;
    apiRequests: number;
    apiErrors: number;
    events: number;
  };
  daily: { date: string; pageviews: number; visitors: number; sessions: number; bots: number; api: number }[];
  hours: number[];
  countries: { code: string; name: string; views: number; visitors: number }[];
  cities: Ranked[];
  pages: Ranked[];
  referrers: Ranked[];
  devices: Ranked[];
  browsers: Ranked[];
  hosts: Ranked[];
  events: Ranked[];
  api: { endpoint: string; count: number; errors: number }[];
  recent: {
    t: number;
    cc: string;
    country: string;
    city: string;
    path: string;
    device: string;
    browser: string;
    host: string;
    bot?: boolean;
  }[];
  bots: {
    included: boolean;
    pageviews: number;
    agents: Ranked[];
    countries: { code: string; name: string; views: number; visitors: number }[];
  };
  store: 'production' | 'preview';
  generatedAt: string;
}

const TOKEN_KEY = 'artflow:admin-token';

export class AuthError extends Error {}

export function getToken(): string | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const { token, expiresAt } = JSON.parse(raw) as { token: string; expiresAt: number };
    return expiresAt > Date.now() ? token : null;
  } catch {
    return null;
  }
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function readError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error ?? `Request failed (${res.status})`;
  } catch {
    return res.status === 404
      ? 'The admin API was not found. It only runs on the Netlify site.'
      : `Request failed (${res.status})`;
  }
}

export async function login(password: string): Promise<void> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw new Error(await readError(res));
  const data = (await res.json()) as { token: string; expiresAt: number };
  localStorage.setItem(TOKEN_KEY, JSON.stringify(data));
}

export async function fetchStats(days: number, includeBots = false): Promise<Stats> {
  const token = getToken();
  if (!token) throw new AuthError('Signed out');
  const res = await fetch(`/api/admin/stats?days=${days}${includeBots ? '&bots=include' : ''}`, {
    headers: { authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (res.status === 401) {
    clearToken();
    throw new AuthError('Your session expired. Sign in again.');
  }
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as Stats;
}
