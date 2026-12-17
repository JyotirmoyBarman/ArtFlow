import { useEffect, useRef, useState } from 'react';
import type { ArtworkSettings } from '@/types';
import { getCachedThumbnail, renderThumbnail } from '@/engine/thumbnails';

/** Lazily renders an artwork thumbnail once the element scrolls into view. */
export function useThumbnail<T extends HTMLElement>(settings: ArtworkSettings, w: number, h: number, priority = 0) {
  const ref = useRef<T>(null);
  const [url, setUrl] = useState<string | undefined>(() => getCachedThumbnail(settings, w, h));
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    const cached = getCachedThumbnail(settings, w, h);
    if (cached) {
      setUrl(cached);
      return;
    }
    renderThumbnail(settings, w, h, priority)
      .then((u) => alive && setUrl(u))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [visible, settings, w, h, priority]);

  return { ref, url };
}
