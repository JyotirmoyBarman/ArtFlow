import { useEffect, useMemo, useState } from 'react';
import { Download, FileImage, Info, Loader2, RectangleHorizontal, RectangleVertical, Square } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { useStudio } from '@/store/studio';
import { usePrefs } from '@/store/prefs';
import { EXPORT_FORMATS, downloadBlob, exportArtworkPng, exportFilename } from '@/engine/export';
import type { ArtworkSettings, AspectId } from '@/types';
import { ArtThumb } from '@/components/ui/ArtThumb';
import { toast } from '@/store/toast';
import { ASPECTS } from '@/engine/settings';

const GROUP_ICON = { Landscape: RectangleHorizontal, Square, Portrait: RectangleVertical };

function nearestAspect(w: number, h: number): AspectId {
  const r = w / h;
  return ASPECTS.reduce((best, a) => (Math.abs(a.ratio - r) < Math.abs(best.ratio - r) ? a : best)).id;
}

interface Props {
  open: boolean;
  onClose: () => void;
  settings?: ArtworkSettings;
  name?: string;
}

/** Export dialog. Without explicit settings it exports the live studio artwork. */
export function ExportDialog({ open, onClose, settings: given, name: givenName }: Props) {
  const live = useStudio((s) => s.settings);
  const liveName = useStudio((s) => s.name);
  const settings = given ?? live;
  const name = givenName ?? liveName;
  const defaultId = usePrefs((s) => s.defaultExport);
  const setPref = usePrefs((s) => s.set);
  const matching = EXPORT_FORMATS.find((f) => f.aspect === settings.aspect);
  const [formatId, setFormatId] = useState<string>(defaultId);
  const [custom, setCustom] = useState({ w: 2400, h: 1600 });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const def = EXPORT_FORMATS.find((f) => f.id === defaultId);
    setFormatId(def && def.aspect === settings.aspect ? def.id : matching?.id ?? 'hd');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const fmt = EXPORT_FORMATS.find((f) => f.id === formatId);
  const width = fmt ? fmt.width : Math.min(8192, Math.max(64, Math.round(custom.w)));
  const height = fmt ? fmt.height : Math.min(8192, Math.max(64, Math.round(custom.h)));
  const outAspect: AspectId = fmt ? fmt.aspect : nearestAspect(width, height);
  const outSettings = useMemo(() => ({ ...settings, aspect: outAspect }), [settings, outAspect]);
  const reflow = outAspect !== settings.aspect;
  const megapixels = ((width * height) / 1e6).toFixed(1);

  const run = async () => {
    setBusy(true);
    try {
      const blob = await exportArtworkPng(outSettings, name, width, height);
      downloadBlob(blob, exportFilename(name, settings, width, height));
      if (fmt) setPref('defaultExport', fmt.id);
      toast.success('PNG downloaded', `${width}×${height} · seed ${settings.seed}`);
      onClose();
    } catch (e) {
      toast.error('Export failed', e instanceof Error ? e.message : 'Try a smaller size.');
    } finally {
      setBusy(false);
    }
  };

  const groups = ['Landscape', 'Square', 'Portrait'] as const;

  return (
    <Modal open={open} onClose={busy ? () => undefined : onClose} title="Download artwork" subtitle="High-resolution PNG rendered straight from the generator — never a screenshot." width="max-w-3xl">
      <div className="grid gap-6 md:grid-cols-[1fr_1.15fr]">
        <div className="space-y-3">
          <div className="checker flex aspect-square items-center justify-center overflow-hidden rounded-xl p-3 ring-1 ring-white/10">
            <div style={{ aspectRatio: `${width} / ${height}` }} className={`overflow-hidden rounded-lg shadow-2xl shadow-black/60 ${width >= height ? 'w-full' : 'h-full'}`}>
              <ArtThumb settings={outSettings} width={width >= height ? 420 : Math.round((420 * width) / height)} height={width >= height ? Math.round((420 * height) / width) : 420} className="h-full w-full" alt="Export preview" priority={5} />
            </div>
          </div>
          <div className="rounded-xl bg-white/[0.03] p-3 text-xs ring-1 ring-white/[0.06]">
            <p className="mb-1.5 flex items-center gap-1.5 font-medium text-ink-200">
              <FileImage className="h-3.5 w-3.5 text-violet-300" /> Embedded metadata
            </p>
            <dl className="grid grid-cols-[70px_1fr] gap-y-1 text-ink-400">
              <dt>Name</dt>
              <dd className="truncate text-ink-200">{name}</dd>
              <dt>Seed</dt>
              <dd className="font-mono text-ink-200">{settings.seed}</dd>
              <dt>Size</dt>
              <dd className="text-ink-200">
                {width} × {height} px · {megapixels} MP
              </dd>
            </dl>
            <p className="mt-2 text-[11px] text-ink-500">Drop the PNG back into My Gallery → Import to restore every setting.</p>
          </div>
        </div>

        <div className="space-y-4">
          {groups.map((g) => {
            const Icon = GROUP_ICON[g];
            return (
              <div key={g}>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-ink-400">
                  <Icon className="h-3.5 w-3.5" /> {g}
                </p>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {EXPORT_FORMATS.filter((f) => f.group === g).map((f) => (
                    <button key={f.id} onClick={() => setFormatId(f.id)} aria-pressed={formatId === f.id} className={`rounded-xl px-3 py-2 text-left transition ${formatId === f.id ? 'bg-brand-soft ring-1 ring-violet-400/60' : 'bg-white/[0.03] ring-1 ring-white/[0.06] hover:bg-white/[0.06]'}`}>
                      <span className="block text-[12.5px] font-medium text-ink-100">{f.label}</span>
                      <span className="block font-mono text-[10.5px] text-ink-400">
                        {f.width}×{f.height}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          <div>
            <button onClick={() => setFormatId('custom')} aria-pressed={formatId === 'custom'} className={`mb-2 text-xs font-medium ${formatId === 'custom' ? 'text-violet-300' : 'text-ink-400 hover:text-ink-200'}`}>
              Custom dimensions
            </button>
            <div className={`flex items-center gap-2 ${formatId === 'custom' ? '' : 'opacity-50'}`} onFocus={() => setFormatId('custom')}>
              <input type="number" min={64} max={8192} value={custom.w} onChange={(e) => setCustom({ ...custom, w: Number(e.target.value) })} className="w-24 rounded-lg bg-white/[0.04] px-2.5 py-1.5 font-mono text-sm text-ink-100 outline-none ring-1 ring-white/[0.08] focus:ring-violet-400/60" aria-label="Custom width" />
              <span className="text-ink-500">×</span>
              <input type="number" min={64} max={8192} value={custom.h} onChange={(e) => setCustom({ ...custom, h: Number(e.target.value) })} className="w-24 rounded-lg bg-white/[0.04] px-2.5 py-1.5 font-mono text-sm text-ink-100 outline-none ring-1 ring-white/[0.08] focus:ring-violet-400/60" aria-label="Custom height" />
              <span className="text-xs text-ink-500">px (max 8192)</span>
            </div>
          </div>
          {reflow && (
            <p className="flex gap-2 rounded-lg bg-sky-400/10 px-3 py-2 text-xs text-sky-200/90">
              <Info className="mt-px h-3.5 w-3.5 shrink-0" /> This format is {outAspect}; the composition will re-flow to fit (your canvas is {settings.aspect}).
            </p>
          )}
          <button onClick={run} disabled={busy} className="bg-brand flex w-full items-center justify-center gap-2 rounded-xl py-3 font-display font-semibold text-white shadow-lg shadow-fuchsia-900/40 ring-1 ring-white/20 transition hover:brightness-110 disabled:opacity-70">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {busy ? `Rendering ${width}×${height}…` : `Download PNG · ${width}×${height}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
