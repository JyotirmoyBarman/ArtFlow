// High-resolution PNG export with embedded ArtFlow metadata.

import type { ArtworkSettings, ExportFormat } from '@/types';
import { canvasToBlob, renderToCanvas } from './renderer';
import { addPngText, readPngText } from '@/utils/pngMeta';
import { sanitizeSettings } from './settings';
import { trackEvent } from '@/analytics/tracker';

export const EXPORT_FORMATS: ExportFormat[] = [
  { id: 'hd', label: 'Full HD', width: 1920, height: 1080, aspect: '16:9', group: 'Landscape' },
  { id: 'qhd', label: 'QHD', width: 2560, height: 1440, aspect: '16:9', group: 'Landscape' },
  { id: '4k', label: '4K UHD', width: 3840, height: 2160, aspect: '16:9', group: 'Landscape' },
  { id: 'land-32', label: 'Print 3:2', width: 3000, height: 2000, aspect: '3:2', group: 'Landscape' },
  { id: 'cinema', label: 'Ultrawide', width: 3440, height: 1474, aspect: '21:9', group: 'Landscape' },
  { id: 'sq-2k', label: 'Square 2K', width: 2048, height: 2048, aspect: '1:1', group: 'Square' },
  { id: 'sq-1080', label: 'Instagram', width: 1080, height: 1080, aspect: '1:1', group: 'Square' },
  { id: 'sq-4k', label: 'Square 4K', width: 4096, height: 4096, aspect: '1:1', group: 'Square' },
  { id: 'port-45', label: 'Portrait 4:5', width: 2160, height: 2700, aspect: '4:5', group: 'Portrait' },
  { id: 'story', label: 'Story 9:16', width: 1080, height: 1920, aspect: '9:16', group: 'Portrait' },
  { id: 'phone-4k', label: 'Phone 4K', width: 2160, height: 3840, aspect: '9:16', group: 'Portrait' },
];

export function fileSafe(name: string): string {
  return (name || 'artwork')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'artwork';
}

export async function exportArtworkPng(settings: ArtworkSettings, name: string, width: number, height: number): Promise<Blob> {
  // Yield so the UI can show progress before the heavy synchronous render.
  await new Promise((r) => setTimeout(r, 30));
  const canvas = renderToCanvas(settings, width, height, 1);
  const raw = await canvasToBlob(canvas, 'image/png');
  canvas.width = 0;
  canvas.height = 0;
  return addPngText(raw, {
    Title: name,
    Software: 'ArtFlow - Create Without Limits',
    Description: `${name} | ${settings.generator}/${settings.variant} | seed ${settings.seed}`,
    'Creation Time': new Date().toISOString(),
    'ArtFlow:Seed': settings.seed,
    'ArtFlow:Name': name,
    'ArtFlow:Settings': JSON.stringify(settings),
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  trackEvent('export');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function exportFilename(name: string, settings: ArtworkSettings, w: number, h: number): string {
  return `artflow-${fileSafe(name)}-${fileSafe(settings.seed)}-${w}x${h}.png`;
}

/** Recover settings from a PNG previously exported by ArtFlow. */
export async function importArtflowPng(file: Blob): Promise<{ settings: ArtworkSettings; name: string } | null> {
  const meta = await readPngText(file);
  if (!meta['ArtFlow:Settings']) return null;
  try {
    const settings = sanitizeSettings(JSON.parse(meta['ArtFlow:Settings']));
    if (!settings) return null;
    return { settings, name: meta['ArtFlow:Name'] || meta.Title || 'Imported artwork' };
  } catch {
    return null;
  }
}
