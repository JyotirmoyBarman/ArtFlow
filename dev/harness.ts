import { GENERATORS } from '@/generators';
import { defaultSettings } from '@/engine/settings';
import { renderToCanvas } from '@/engine/renderer';
import { PRESETS } from '@/presets';

const which = new URLSearchParams(location.search).get('mode') ?? 'gens';
const items: { label: string; s: ReturnType<typeof defaultSettings> }[] = [];
if (which === 'presets') {
  for (const p of PRESETS) items.push({ label: p.name, s: p.settings });
} else {
  for (const g of GENERATORS) for (const v of g.variants) {
    const s = defaultSettings(g.id, v.id); s.seed = 'TEST-SEED';
    items.push({ label: `${g.id}/${v.id}`, s });
  }
}
const times: string[] = [];
for (const it of items) {
  const t0 = performance.now();
  const c = renderToCanvas(it.s, 640, 360, 1);
  const dt = performance.now() - t0;
  times.push(`${it.label}: ${dt.toFixed(0)}ms`);
  const f = document.createElement('figure');
  const img = document.createElement('img'); img.src = c.toDataURL();
  const cap = document.createElement('figcaption'); cap.textContent = `${it.label} ${dt.toFixed(0)}ms`;
  f.append(img, cap); document.body.append(f);
}
(window as any).__done = times;
