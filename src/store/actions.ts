// High-level actions shared by the toolbar, keyboard shortcuts and pages.

import type { ArtworkSettings } from '@/types';
import { useStudio } from './studio';
import { useGallery } from './gallery';
import { useRouter } from './router';
import { toast } from './toast';
import { getGenerator } from '@/generators';
import { sanitizeSettings } from '@/engine/settings';
import { trackEvent } from '@/analytics/tracker';

export async function copyText(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`, text.length > 60 ? undefined : text);
  } catch {
    // Fallback for non-secure contexts
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (ok) toast.success(`${label} copied`, text.length > 60 ? undefined : text);
    else toast.error('Clipboard unavailable', 'Copy it manually instead.');
  }
}

export function copySeed(): void {
  void copyText(useStudio.getState().settings.seed, 'Seed');
}

export function shareLink(settings: ArtworkSettings, name: string): string {
  trackEvent('share');
  const json = JSON.stringify({ s: settings, n: name });
  const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${window.location.origin}${window.location.pathname}#/create?art=${b64}`;
}

export function readShareLink(): { settings: ArtworkSettings; name: string } | null {
  const m = window.location.hash.match(/[?&]art=([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(escape(atob(b64)));
    const data = JSON.parse(json) as { s: unknown; n?: string };
    const settings = sanitizeSettings(data.s);
    return settings ? { settings, name: typeof data.n === 'string' ? data.n.slice(0, 80) : 'Shared artwork' } : null;
  } catch {
    return null;
  }
}

export async function saveCurrent(): Promise<void> {
  const st = useStudio.getState();
  try {
    const exists = st.savedId && useGallery.getState().items.some((i) => i.id === st.savedId);
    const item = await useGallery.getState().save(st.settings, st.name, exists ? st.savedId : null);
    useStudio.getState().setSavedId(item.id);
    trackEvent('save');
    toast.success(exists ? 'Gallery artwork updated' : 'Saved to My Gallery', item.name);
  } catch (e) {
    toast.error('Could not save artwork', e instanceof Error ? e.message : undefined);
  }
}

export function openInEditor(settings: ArtworkSettings, name?: string, savedId?: string | null): void {
  useStudio.getState().loadSettings(settings, { name, savedId: savedId ?? null });
  useRouter.getState().go('create');
  toast.info(`Loaded “${name ?? getGenerator(settings.generator).name}”`, `Seed ${settings.seed}`);
}

export function toggleFullscreen(): void {
  const st = useStudio.getState();
  const next = !st.ui.fullscreen;
  st.setUi({ fullscreen: next });
  try {
    if (next && document.fullscreenEnabled && !document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else if (!next && document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => undefined);
    }
  } catch {
    /* CSS fullscreen fallback is already active */
  }
}
