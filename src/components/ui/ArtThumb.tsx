import { motion } from 'framer-motion';
import type { ArtworkSettings } from '@/types';
import { useThumbnail } from '@/hooks/useThumbnail';

interface Props {
  settings: ArtworkSettings;
  width?: number;
  height?: number;
  className?: string;
  alt: string;
  priority?: number;
}

/** An artwork thumbnail rendered by ArtFlow's own engine (never stock imagery). */
export function ArtThumb({ settings, width = 400, height = 225, className = '', alt, priority = 0 }: Props) {
  const { ref, url } = useThumbnail<HTMLDivElement>(settings, width, height, priority);
  return (
    <div ref={ref} className={`relative overflow-hidden bg-ink-900 ${className}`}>
      {url ? (
        <motion.img initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }} src={url} alt={alt} className="h-full w-full object-cover" draggable={false} />
      ) : (
        <div className="shimmer absolute inset-0" aria-hidden />
      )}
    </div>
  );
}
