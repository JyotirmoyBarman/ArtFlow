// Queued, cached thumbnail rendering so galleries and preset grids never
// block the UI: one job per idle slice, results memoized by settings.

import type { ArtworkSettings } from '@/types';
import { renderToCanvas } from './renderer';
import { settingsKey } from './settings';

interface Job {
  key: string;
  settings: ArtworkSettings;
  w: number;
  h: number;
  resolve: (url: string) => void;
  reject: (e: unknown) => void;
  priority: number;
}

const cache = new Map<string, string>();
const pending = new Map<string, Promise<string>>();
const queue: Job[] = [];
let running = false;
const MAX_CACHE = 160;

const idle: (cb: () => void) => void =
  typeof window !== 'undefined' && 'requestIdleCallback' in window
    ? (cb) => (window as Window & typeof globalThis).requestIdleCallback(() => cb(), { timeout: 120 })
    : (cb) => setTimeout(cb, 16);

function pump() {
  if (running) return;
  const job = queue.sort((a, b) => b.priority - a.priority).shift();
  if (!job) return;
  running = true;
  idle(() => {
    try {
      const canvas = renderToCanvas(job.settings, job.w, job.h, 1);
      const url = canvas.toDataURL('image/jpeg', 0.86);
      canvas.width = 0;
      canvas.height = 0;
      cache.set(job.key, url);
      if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value as string);
      job.resolve(url);
    } catch (e) {
      job.reject(e);
    } finally {
      pending.delete(job.key);
      running = false;
      pump();
    }
  });
}

export function getCachedThumbnail(settings: ArtworkSettings, w: number, h: number): string | undefined {
  return cache.get(`${w}x${h}:${settingsKey(settings)}`);
}

export function renderThumbnail(settings: ArtworkSettings, w: number, h: number, priority = 0): Promise<string> {
  const key = `${w}x${h}:${settingsKey(settings)}`;
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  const inflight = pending.get(key);
  if (inflight) return inflight;
  const p = new Promise<string>((resolve, reject) => {
    queue.push({ key, settings, w, h, resolve, reject, priority });
  });
  pending.set(key, p);
  pump();
  return p;
}
