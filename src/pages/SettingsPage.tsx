import { useState, type ReactNode } from 'react';
import { Accessibility, Gauge, HardDrive, Info, Keyboard, MousePointer2, Sparkles } from 'lucide-react';
import { usePrefs, IS_LOW_END, type MotionPref } from '@/store/prefs';
import { useGallery } from '@/store/gallery';
import { useStudio } from '@/store/studio';
import { Toggle } from '@/components/ui/Toggle';
import { Segmented } from '@/components/ui/Segmented';
import { Modal } from '@/components/ui/Modal';
import { toast } from '@/store/toast';
import { SHORTCUTS } from '@/hooks/useKeyboardShortcuts';
import { EXPORT_FORMATS } from '@/engine/export';
import { GENERATORS } from '@/generators';
import type { QualityLevel } from '@/types';

function Card({ icon, title, children, description }: { icon: ReactNode; title: string; description?: string; children: ReactNode }) {
  return (
    <section className="glass rounded-2xl p-5">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink-100">
        <span className="text-violet-300">{icon}</span> {title}
      </h2>
      {description && <p className="mt-1 text-sm text-ink-400">{description}</p>}
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

export function SettingsPage() {
  const p = usePrefs();
  const items = useGallery((s) => s.items);
  const clearAll = useGallery((s) => s.clearAll);
  const clearRecents = useStudio((s) => s.clearRecents);
  const [confirm, setConfirm] = useState(false);

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-ink-400">Preferences are stored locally in your browser.</p>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Card icon={<Sparkles className="h-4 w-4" />} title="Generation" description="What happens when you press Generate.">
            <Toggle id="pref-palette" checked={p.randomPaletteOnGenerate} onChange={(v) => p.set('randomPaletteOnGenerate', v)} label="Random colour palette" description="Pick a fresh harmony with every new artwork" />
            <Toggle id="pref-style" checked={p.randomStyleOnGenerate} onChange={(v) => p.set('randomStyleOnGenerate', v)} label="Random art style" description="Surprise me with a different generator each time" />
          </Card>

          <Card icon={<Gauge className="h-4 w-4" />} title="Performance" description={IS_LOW_END ? 'A lighter device was detected — Draft quality is recommended.' : 'Preview quality for the live canvas.'}>
            <Segmented<QualityLevel>
              ariaLabel="Preview quality"
              value={p.quality}
              onChange={(v) => p.set('quality', v)}
              options={[
                { value: 'draft', label: 'Draft' },
                { value: 'standard', label: 'Standard' },
                { value: 'high', label: 'High (Retina)' },
              ]}
            />
            <p className="text-xs text-ink-500">Lower quality renders faster and caps animated particle counts. Exports always render at full resolution.</p>
            <label className="block text-sm text-ink-300">
              Default export size
              <select value={p.defaultExport} onChange={(e) => p.set('defaultExport', e.target.value)} className="mt-1.5 w-full rounded-xl bg-white/[0.04] px-3 py-2 text-sm text-ink-100 outline-none ring-1 ring-white/[0.08]">
                {EXPORT_FORMATS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label} — {f.width}×{f.height}
                  </option>
                ))}
              </select>
            </label>
          </Card>

          <Card icon={<Accessibility className="h-4 w-4" />} title="Motion & accessibility">
            <Segmented<MotionPref>
              ariaLabel="Motion"
              value={p.motion}
              onChange={(v) => p.set('motion', v)}
              options={[
                { value: 'system', label: 'Follow system' },
                { value: 'reduce', label: 'Reduce motion' },
                { value: 'full', label: 'Full motion' },
              ]}
            />
            <p className="text-xs text-ink-500">Reduced motion calms interface transitions, stops ambient effects and limits animated-art speed.</p>
            <Toggle id="pref-tooltips" checked={p.showTooltips} onChange={(v) => p.set('showTooltips', v)} label="Show tooltips" />
            <Toggle id="pref-overlay" checked={p.showOverlayInfo} onChange={(v) => p.set('showOverlayInfo', v)} label="Canvas info overlay" description="Style badge, name and seed on the artwork preview" />
          </Card>

          <Card icon={<MousePointer2 className="h-4 w-4" />} title="Interaction">
            <Toggle id="pref-mouse" checked={p.mouseInteraction} onChange={(v) => p.set('mouseInteraction', v)} label="Mouse interaction in animations" description="Particles react to your cursor" />
          </Card>

          <Card icon={<HardDrive className="h-4 w-4" />} title="Data" description="Everything lives in this browser — no account, no server.">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-300">Saved artworks</span>
              <span className="font-mono text-ink-100">{items.length}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => { clearRecents(); toast.info('Recent history cleared'); }} className="rounded-xl bg-white/[0.05] px-3 py-2 text-sm text-ink-200 ring-1 ring-white/[0.08] hover:bg-white/10">
                Clear recent history
              </button>
              <button onClick={() => { p.reset(); toast.info('Preferences reset'); }} className="rounded-xl bg-white/[0.05] px-3 py-2 text-sm text-ink-200 ring-1 ring-white/[0.08] hover:bg-white/10">
                Reset preferences
              </button>
              <button onClick={() => setConfirm(true)} disabled={!items.length} className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm text-rose-200 ring-1 ring-rose-400/20 hover:bg-rose-500/25 disabled:opacity-40">
                Delete gallery
              </button>
            </div>
          </Card>

          <Card icon={<Keyboard className="h-4 w-4" />} title="Keyboard shortcuts">
            <ul className="grid gap-1.5 text-sm">
              {SHORTCUTS.map((s) => (
                <li key={s.keys} className="flex items-center justify-between gap-3">
                  <span className="text-ink-300">{s.label}</span>
                  <kbd className="shrink-0 rounded-md border border-white/10 bg-white/5 px-1.5 py-px font-mono text-[11px] text-ink-300">{s.keys}</kbd>
                </li>
              ))}
            </ul>
          </Card>

          <Card icon={<Info className="h-4 w-4" />} title="About ArtFlow">
            <p className="text-sm leading-relaxed text-ink-300">
              ArtFlow is a generative-art studio with {GENERATORS.length} engines and {GENERATORS.reduce((n, g) => n + g.variants.length, 0)} pattern types. Every artwork is a pure function of its seed and settings, so it can be recreated exactly. Rendered with p5.js and the HTML canvas.
            </p>
            <p className="font-display text-sm text-gradient">Create Without Limits.</p>
          </Card>
        </div>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Delete entire gallery?" subtitle={`All ${items.length} saved artworks will be removed from this device.`} width="max-w-md">
        <div className="flex justify-end gap-2">
          <button onClick={() => setConfirm(false)} className="rounded-xl px-4 py-2 text-sm text-ink-300 hover:bg-white/5">Cancel</button>
          <button onClick={async () => { await clearAll(); setConfirm(false); toast.info('Gallery deleted'); }} className="rounded-xl bg-rose-500/90 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500">
            Delete everything
          </button>
        </div>
      </Modal>
    </div>
  );
}
