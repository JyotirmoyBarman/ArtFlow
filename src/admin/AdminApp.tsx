// The private /admin analytics dashboard.

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  Activity,
  ArrowUpRight,
  Bot,
  Eye,
  EyeOff,
  Globe2,
  Loader2,
  LockKeyhole,
  LogOut,
  MapPin,
  MousePointerClick,
  RefreshCw,
  Server,
  Sparkles,
  Users,
} from 'lucide-react';
import { LogoMark } from '@/components/layout/Logo';
import { NO_TRACK_KEY } from '@/analytics/tracker';
import { AuthError, clearToken, fetchStats, getToken, login, type Stats } from './api';
import { BarList, ColumnChart, type Column } from './charts';
import { EVENT_LABELS, PAGE_LABELS, countryName, flag, longDate, num, pct, shortDate, timeAgo } from './format';

const FILTER_BOTS_KEY = 'artflow:admin-filter-bots';

const RANGES = [
  { days: 1, label: 'Today' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
] as const;

type Metric = 'visitors' | 'pageviews' | 'api';
const METRICS: { id: Metric; label: string }[] = [
  { id: 'visitors', label: 'Visitors' },
  { id: 'pageviews', label: 'Page views' },
  { id: 'api', label: 'API requests' },
];

export default function AdminApp() {
  const [authed, setAuthed] = useState(() => !!getToken());
  const [notice, setNotice] = useState<string | null>(null);
  return authed ? (
    <Dashboard
      onSignOut={(msg) => {
        clearToken();
        setNotice(msg ?? null);
        setAuthed(false);
      }}
    />
  ) : (
    <Login notice={notice} onDone={() => setAuthed(true)} />
  );
}

// ---------------------------------------------------------------------------

function Login({ notice, onDone }: { notice: string | null; onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(notice);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await login(password);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-full place-items-center px-5 py-12">
      <form onSubmit={submit} className="glass-strong w-full max-w-sm rounded-3xl p-7 shadow-2xl">
        <div className="flex items-center gap-3">
          <LogoMark className="h-10 w-10" />
          <div>
            <h1 className="font-display text-xl font-bold text-white">ArtFlow Admin</h1>
            <p className="text-[13px] text-ink-400">Private analytics</p>
          </div>
        </div>
        <label htmlFor="pw" className="mt-7 block text-[13px] font-medium text-ink-200">
          Password
        </label>
        <div className="relative mt-2">
          <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            id="pw"
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl bg-white/[0.05] py-2.5 pl-9 pr-10 font-mono text-[14px] text-white ring-1 ring-white/10 outline-none transition focus:ring-violet-400/70"
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Hide password' : 'Show password'}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-400 transition hover:text-white"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-[13px] text-rose-300">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={!password || busy}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-flow-violet to-flow-fuchsia py-2.5 text-[14px] font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110 disabled:opacity-50"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <a href="../" className="mt-5 block text-center text-[12px] text-ink-400 transition hover:text-ink-200">
          ← Back to ArtFlow
        </a>
      </form>
    </main>
  );
}

// ---------------------------------------------------------------------------

function Dashboard({ onSignOut }: { onSignOut: (msg?: string) => void }) {
  const [days, setDays] = useState<number>(30);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metric, setMetric] = useState<Metric>('visitors');
  const [table, setTable] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [tracked, setTracked] = useState(() => localStorage.getItem(NO_TRACK_KEY) !== '1');
  const [filterBots, setFilterBots] = useState(() => localStorage.getItem(FILTER_BOTS_KEY) !== '0');

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      try {
        const s = await fetchStats(days, !filterBots);
        setStats(s);
        setError(null);
      } catch (e) {
        if (e instanceof AuthError) return onSignOut(e.message);
        setError(e instanceof Error ? e.message : 'Could not load analytics');
      } finally {
        setLoading(false);
        setNow(Date.now());
      }
    },
    [days, filterBots, onSignOut],
  );

  useEffect(() => {
    void load();
    const id = setInterval(() => document.visibilityState === 'visible' && void load(true), 60_000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const toggleBots = () => {
    const next = !filterBots;
    localStorage.setItem(FILTER_BOTS_KEY, next ? '1' : '0');
    setFilterBots(next);
  };

  const toggleTracking = () => {
    const next = !tracked;
    if (next) localStorage.removeItem(NO_TRACK_KEY);
    else localStorage.setItem(NO_TRACK_KEY, '1');
    setTracked(next);
  };

  const columns: Column[] = useMemo(() => {
    if (!stats) return [];
    if (stats.range.days === 1) {
      // Hourly view for "Today". Hours are UTC; label them in the viewer's local time.
      const dayStart = Date.parse(`${stats.range.to}T00:00:00Z`);
      if (metric !== 'pageviews') {
        // Visitors and API calls are only stored per day: show the single day.
        const d = stats.daily[stats.daily.length - 1];
        const value = metric === 'visitors' ? d.visitors : d.api;
        return [{ key: d.date, label: shortDate(d.date), title: longDate(d.date), value }];
      }
      return stats.hours.map((v, h) => {
        const t = new Date(dayStart + h * 3_600_000);
        const label = t.toLocaleTimeString('en', { hour: 'numeric' });
        return { key: String(h), label, title: `${label} – ${new Date(t.getTime() + 3_600_000).toLocaleTimeString('en', { hour: 'numeric' })}`, value: v };
      });
    }
    return stats.daily.map((d) => ({
      key: d.date,
      label: shortDate(d.date),
      title: longDate(d.date),
      value: metric === 'visitors' ? d.visitors : metric === 'pageviews' ? d.pageviews : d.api,
    }));
  }, [stats, metric]);

  const t = stats?.totals;
  const generated = stats?.events.find((e) => e.key === 'generate')?.count ?? 0;

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <a href="../" className="flex items-center gap-2.5" title="Open ArtFlow">
            <LogoMark className="h-8 w-8" />
            <span className="leading-tight">
              <span className="block font-display text-[16px] font-bold text-white">ArtFlow Admin</span>
              <span className="block text-[11px] text-ink-400">Visitors &amp; API analytics</span>
            </span>
          </a>
          {stats?.store === 'preview' && (
            <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 ring-1 ring-amber-300/20">
              Preview data
            </span>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Date range" className="flex rounded-xl bg-white/[0.04] p-1 ring-1 ring-white/[0.07]">
              {RANGES.map((r) => (
                <button
                  key={r.days}
                  role="tab"
                  aria-selected={days === r.days}
                  onClick={() => setDays(r.days)}
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                    days === r.days ? 'bg-white/[0.1] text-white' : 'text-ink-300 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <button
              role="switch"
              aria-checked={filterBots}
              onClick={toggleBots}
              title={filterBots ? 'Bots and crawlers are hidden from every number' : 'Bots and crawlers are included in every number'}
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-[12px] font-medium ring-1 transition ${
                filterBots
                  ? 'bg-violet-500/15 text-violet-100 ring-violet-400/30'
                  : 'bg-white/[0.04] text-ink-300 ring-white/[0.07] hover:text-white'
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              Filter out bots
              <span
                aria-hidden
                className={`relative h-4 w-7 rounded-full transition ${filterBots ? 'bg-violet-500' : 'bg-white/15'}`}
              >
                <span
                  className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${filterBots ? 'left-3.5' : 'left-0.5'}`}
                />
              </span>
            </button>
            <button
              onClick={() => void load()}
              className="flex items-center gap-1.5 rounded-xl bg-white/[0.04] px-3 py-2 text-[12px] font-medium text-ink-200 ring-1 ring-white/[0.07] transition hover:text-white"
              title="Refresh (auto-refreshes every minute)"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={() => onSignOut()}
              className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-medium text-ink-300 transition hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {error && (
          <div role="alert" className="rounded-2xl bg-rose-500/10 px-4 py-3 text-[13px] text-rose-200 ring-1 ring-rose-400/20">
            {error}
          </div>
        )}

        {stats && stats.bots.pageviews > 0 && (
          <p className="flex items-center gap-2 text-[12px] text-ink-400">
            <Bot className="h-3.5 w-3.5" />
            {filterBots
              ? `${num(stats.bots.pageviews)} bot page ${stats.bots.pageviews === 1 ? 'view' : 'views'} hidden in this period.`
              : `Including ${num(stats.bots.pageviews)} bot page ${stats.bots.pageviews === 1 ? 'view' : 'views'} in this period.`}
          </p>
        )}

        {!stats && loading && (
          <div className="grid h-80 place-items-center text-ink-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        )}

        {stats && t && (
          <>
            <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <Kpi icon={<Users />} label="Visitors" value={t.visitors} hint="Unique per day" />
              <Kpi icon={<Eye />} label="Page views" value={t.pageviews} hint={`${num(t.sessions)} sessions`} />
              <Kpi icon={<Globe2 />} label="Countries" value={t.countries} hint={stats.countries[0] ? `Top: ${countryName(stats.countries[0].code, stats.countries[0].name)}` : '—'} />
              <Kpi icon={<Server />} label="API requests" value={t.apiRequests} hint={t.apiErrors ? `${num(t.apiErrors)} errors (${pct(t.apiErrors, t.apiRequests)})` : 'No errors'} warn={t.apiErrors > 0} />
              <Kpi icon={<Sparkles />} label="Artworks generated" value={generated} hint={`${num(t.events)} app actions`} />
              <Kpi icon={<MousePointerClick />} label="Pages / session" value={t.sessions ? +(t.pageviews / t.sessions).toFixed(1) : 0} hint="Average" />
            </section>

            <Card
              title={stats.range.days === 1 && metric === 'pageviews' ? 'Page views by hour (your local time)' : 'Over time'}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex rounded-lg bg-white/[0.04] p-0.5 ring-1 ring-white/[0.06]">
                    {METRICS.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setMetric(m.id)}
                        aria-pressed={metric === m.id}
                        className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition ${
                          metric === m.id ? 'bg-white/[0.1] text-white' : 'text-ink-300 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => setTable((v) => !v)}
                    aria-pressed={table}
                    className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-ink-300 ring-1 ring-white/[0.06] transition hover:text-white"
                  >
                    {table ? 'Chart' : 'Table'}
                  </button>
                </div>
              }
            >
              <ColumnChart data={columns} metric={METRICS.find((m) => m.id === metric)!.label} showTable={table} />
            </Card>

            <div className="grid gap-5 lg:grid-cols-5">
              <Card title="Visitors by country" icon={<Globe2 />} className="lg:col-span-3">
                <CountryTable stats={stats} />
              </Card>
              <Card title="Live visits" icon={<Activity />} className="lg:col-span-2" subtitle="Latest 50, all time">
                <RecentList stats={stats} now={now} />
              </Card>
            </div>

            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              <Card title="Top cities" icon={<MapPin />}>
                <BarList
                  total={t.pageviews}
                  rows={stats.cities.map((c) => {
                    const cc = c.key.slice(-2);
                    return { key: c.key, label: `${flag(cc)}  ${c.key.slice(0, -4)}`, value: c.count };
                  })}
                />
              </Card>
              <Card title="Pages" icon={<Eye />}>
                <BarList total={t.pageviews} rows={stats.pages.map((p) => ({ key: p.key, label: PAGE_LABELS[p.key] ?? p.key, value: p.count }))} />
              </Card>
              <Card title="Where visitors came from" icon={<ArrowUpRight />}>
                <BarList total={t.sessions} rows={stats.referrers.map((r) => ({ key: r.key, label: r.key, value: r.count }))} />
              </Card>
              <Card title="App activity" icon={<Sparkles />}>
                <BarList total={t.events} rows={stats.events.map((e) => ({ key: e.key, label: EVENT_LABELS[e.key] ?? e.key, value: e.count }))} empty="No artworks made yet" />
              </Card>
              <Card title="Devices & browsers" icon={<MousePointerClick />}>
                <BarList total={t.sessions} rows={stats.devices.map((d) => ({ key: d.key, label: d.key[0].toUpperCase() + d.key.slice(1), value: d.count }))} />
                <div className="my-4 border-t border-white/[0.06]" />
                <BarList total={t.sessions} rows={stats.browsers.map((b) => ({ key: b.key, label: b.key, value: b.count }))} limit={5} />
              </Card>
              <Card title="API requests" icon={<Server />} subtitle="Calls to this site's functions">
                <ApiTable stats={stats} />
                {stats.hosts.length > 0 && (
                  <>
                    <h3 className="mb-3 mt-5 text-[11px] font-medium uppercase tracking-wider text-ink-400">Page views by site</h3>
                    <BarList total={t.pageviews} rows={stats.hosts.map((h) => ({ key: h.key, label: h.key, value: h.count }))} limit={4} />
                  </>
                )}
              </Card>
              <Card
                title="Bots & crawlers"
                icon={<Bot />}
                subtitle={filterBots ? 'Hidden from every other number on this page' : 'Included in every number on this page'}
              >
                <BarList
                  total={stats.bots.pageviews}
                  rows={stats.bots.agents.map((a) => ({ key: a.key, label: a.key, value: a.count }))}
                  empty="No bots in this period"
                  limit={6}
                />
                {stats.bots.countries.length > 0 && (
                  <p className="mt-4 text-[12px] text-ink-400">
                    From{' '}
                    {stats.bots.countries
                      .slice(0, 4)
                      .map((c) => `${flag(c.code)} ${countryName(c.code, c.name)}`)
                      .join(', ')}
                  </p>
                )}
              </Card>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[12px] text-ink-400">
              <span>
                {longDate(stats.range.from)} – {longDate(stats.range.to)} (UTC days) · updated {timeAgo(Date.parse(stats.generatedAt), now)}
              </span>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={tracked} onChange={toggleTracking} className="accent-violet-500" />
                Count my own visits from this browser
              </label>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Kpi({ icon, label, value, hint, warn }: { icon: ReactNode; label: string; value: number; hint: string; warn?: boolean }) {
  return (
    <div className="glass rounded-2xl p-4">
      <div className="flex items-center gap-2 text-[12px] font-medium text-ink-300 [&>svg]:h-3.5 [&>svg]:w-3.5 [&>svg]:text-ink-400">
        {icon}
        {label}
      </div>
      <div className="mt-2 font-display text-[28px] font-bold leading-none tabular-nums text-white">{num(value)}</div>
      <div className={`mt-2 truncate text-[12px] ${warn ? 'text-amber-200' : 'text-ink-400'}`}>{hint}</div>
    </div>
  );
}

function Card({
  title,
  subtitle,
  icon,
  actions,
  className = '',
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`glass rounded-2xl p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold text-white [&>svg]:h-4 [&>svg]:w-4 [&>svg]:text-ink-400">
            {icon}
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-[12px] text-ink-400">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function CountryTable({ stats }: { stats: Stats }) {
  const [all, setAll] = useState(false);
  const rows = stats.countries;
  const totalVisitors = stats.totals.visitors;
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  if (!rows.length) return <p className="py-10 text-center text-[13px] text-ink-400">No visits in this period yet</p>;
  const shown = all ? rows : rows.slice(0, 10);
  return (
    <div>
      <table className="w-full text-left text-[13px]">
        <thead className="text-[11px] uppercase tracking-wider text-ink-400">
          <tr>
            <th className="pb-2 font-medium">Country</th>
            <th className="w-[38%] pb-2 font-medium">
              <span className="sr-only">Share</span>
            </th>
            <th className="pb-2 text-right font-medium">Visitors</th>
            <th className="pb-2 text-right font-medium">Views</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((c) => (
            <tr key={c.code} className="border-t border-white/[0.04]">
              <td className="py-2 pr-3">
                <span className="mr-2 text-[16px]" aria-hidden>
                  {flag(c.code)}
                </span>
                <span className="text-ink-100">{countryName(c.code, c.name)}</span>
              </td>
              <td className="py-2 pr-4">
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                  <div className="h-full rounded-full bg-[#9b72f0]" style={{ width: `${Math.max(1.5, (c.visitors / max) * 100)}%` }} />
                </div>
              </td>
              <td className="py-2 text-right font-mono tabular-nums text-ink-100">
                {num(c.visitors)}
                <span className="ml-1.5 text-[11px] text-ink-400">{pct(c.visitors, totalVisitors)}</span>
              </td>
              <td className="py-2 pl-3 text-right font-mono tabular-nums text-ink-300">{num(c.views)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 10 && (
        <button onClick={() => setAll((v) => !v)} className="mt-3 text-[12px] font-medium text-violet-300 transition hover:text-violet-200">
          {all ? 'Show top 10' : `Show all ${rows.length} countries`}
        </button>
      )}
    </div>
  );
}

function RecentList({ stats, now }: { stats: Stats; now: number }) {
  if (!stats.recent.length) return <p className="py-10 text-center text-[13px] text-ink-400">Nobody has visited yet</p>;
  return (
    <ul className="max-h-[420px] space-y-1 overflow-auto pr-1">
      {stats.recent.map((v, i) => (
        <li key={`${v.t}-${i}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-[13px] transition hover:bg-white/[0.03]">
          <span className="text-[18px]" aria-hidden>
            {flag(v.cc)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-ink-100">
              {v.city ? `${v.city}, ` : ''}
              {countryName(v.cc, v.country)}
              {v.bot && (
                <span className="ml-2 rounded bg-white/[0.06] px-1.5 py-0.5 align-middle text-[10px] font-medium uppercase tracking-wide text-ink-300">
                  bot
                </span>
              )}
            </span>
            <span className="block truncate text-[11px] text-ink-400">
              {PAGE_LABELS[v.path] ?? v.path} · {v.device} · {v.browser}
              {v.host && !v.host.endsWith('netlify.app') ? ` · ${v.host}` : ''}
            </span>
          </span>
          <span className="shrink-0 text-[11px] text-ink-400" title={new Date(v.t).toLocaleString()}>
            {timeAgo(v.t, now)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ApiTable({ stats }: { stats: Stats }) {
  if (!stats.api.length) return <p className="py-6 text-center text-[13px] text-ink-400">No API requests yet</p>;
  return (
    <table className="w-full text-left text-[13px]">
      <thead className="text-[11px] uppercase tracking-wider text-ink-400">
        <tr>
          <th className="pb-2 font-medium">Endpoint</th>
          <th className="pb-2 text-right font-medium">Requests</th>
          <th className="pb-2 text-right font-medium">Errors</th>
        </tr>
      </thead>
      <tbody>
        {stats.api.map((a) => (
          <tr key={a.endpoint} className="border-t border-white/[0.04]">
            <td className="py-2 font-mono text-[12px] text-ink-100">{a.endpoint}</td>
            <td className="py-2 text-right font-mono tabular-nums text-ink-100">{num(a.count)}</td>
            <td className={`py-2 text-right font-mono tabular-nums ${a.errors ? 'text-amber-200' : 'text-ink-400'}`}>
              {num(a.errors)}
              {a.errors > 0 && <span className="ml-1.5 text-[11px]">({pct(a.errors, a.count)})</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
