// Local gallery persisted in IndexedDB (falls back to memory if unavailable).

import { create } from 'zustand';
import { createStore, del, entries, set as idbSet, clear } from 'idb-keyval';
import type { ArtworkSettings, SavedArtwork } from '@/types';
import { renderToCanvas } from '@/engine/renderer';
import { aspectRatio, sanitizeSettings } from '@/engine/settings';
import { uid } from '@/utils/random';

const store = typeof indexedDB !== 'undefined' ? createStore('artflow-db', 'gallery') : null;

interface GalleryState {
  items: SavedArtwork[];
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  save: (settings: ArtworkSettings, name: string, existingId?: string | null) => Promise<SavedArtwork>;
  rename: (id: string, name: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
}

export function makeThumbnail(settings: ArtworkSettings): string {
  const ratio = aspectRatio(settings.aspect);
  const w = ratio >= 1 ? 560 : Math.round(560 * ratio);
  const h = ratio >= 1 ? Math.round(560 / ratio) : 560;
  const c = renderToCanvas(settings, w, h, 1);
  const url = c.toDataURL('image/jpeg', 0.88);
  c.width = 0;
  c.height = 0;
  return url;
}

async function persist(item: SavedArtwork) {
  if (store) await idbSet(item.id, item, store);
}

export const useGallery = create<GalleryState>((set, get) => ({
  items: [],
  loaded: false,
  error: null,

  load: async () => {
    if (get().loaded || !store) {
      set({ loaded: true });
      return;
    }
    try {
      const all = await entries<string, SavedArtwork>(store);
      const items = all
        .map(([, v]) => v)
        .filter((v) => v && typeof v.id === 'string')
        .map((v) => ({ ...v, settings: sanitizeSettings(v.settings) }))
        .filter((v): v is SavedArtwork => !!v.settings)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      set({ items, loaded: true });
    } catch (e) {
      set({ loaded: true, error: e instanceof Error ? e.message : 'Storage unavailable' });
    }
  },

  save: async (settings, name, existingId) => {
    const now = Date.now();
    const existing = existingId ? get().items.find((i) => i.id === existingId) : undefined;
    const item: SavedArtwork = {
      id: existing?.id ?? uid(),
      name: name.trim() || 'Untitled',
      settings,
      thumbnail: makeThumbnail(settings),
      favorite: existing?.favorite ?? false,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await persist(item);
    set({ items: [item, ...get().items.filter((i) => i.id !== item.id)] });
    return item;
  },

  rename: async (id, name) => {
    const item = get().items.find((i) => i.id === id);
    if (!item) return;
    const next = { ...item, name: name.trim() || item.name, updatedAt: Date.now() };
    await persist(next);
    set({ items: get().items.map((i) => (i.id === id ? next : i)) });
  },

  remove: async (id) => {
    if (store) await del(id, store);
    set({ items: get().items.filter((i) => i.id !== id) });
  },

  toggleFavorite: async (id) => {
    const item = get().items.find((i) => i.id === id);
    if (!item) return;
    const next = { ...item, favorite: !item.favorite };
    await persist(next);
    set({ items: get().items.map((i) => (i.id === id ? next : i)) });
  },

  clearAll: async () => {
    if (store) await clear(store);
    set({ items: [] });
  },
}));
