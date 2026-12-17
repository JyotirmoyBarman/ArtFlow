import { Copy, Download, Minimize2, Pause, Play, Sparkles } from 'lucide-react';
import { useStudio } from '@/store/studio';
import { usePrefs } from '@/store/prefs';
import { getGenerator } from '@/generators';
import { copySeed, toggleFullscreen } from '@/store/actions';
import { GeneratorIcon } from '@/components/ui/GeneratorIcon';

export function CanvasOverlay({ fps }: { fps: number | null }) {
  const generator = useStudio((s) => s.settings.generator);
  const variant = useStudio((s) => s.settings.variant);
  const seed = useStudio((s) => s.settings.seed);
  const name = useStudio((s) => s.name);
  const fullscreen = useStudio((s) => s.ui.fullscreen);
  const anim = useStudio((s) => s.anim);
  const show = usePrefs((s) => s.showOverlayInfo);
  const g = getGenerator(generator);
  const v = g.variants.find((x) => x.id === variant);

  return (
    <>
      {show && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-2 p-3 opacity-90">
          <span className="flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white/90 ring-1 ring-white/10 backdrop-blur-md">
            <GeneratorIcon name={g.icon} className="h-3.5 w-3.5 text-violet-300" />
            {g.name}
            <span className="text-white/40">·</span>
            <span className="text-white/70">{v?.name}</span>
          </span>
          {fps !== null && <span className="rounded-full bg-black/45 px-2 py-1 font-mono text-[10px] text-emerald-300/90 ring-1 ring-white/10 backdrop-blur-md">{fps} fps</span>}
        </div>
      )}
      {show && (
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/55 to-transparent p-3 pt-10">
          <p className="pointer-events-none truncate font-display text-sm font-medium text-white/90 drop-shadow">{name}</p>
          <button onClick={copySeed} className="group flex shrink-0 items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 font-mono text-[11px] text-white/80 ring-1 ring-white/10 backdrop-blur-md transition hover:text-white hover:ring-white/25" aria-label="Copy seed">
            <span className="text-white/45">seed</span> {seed}
            <Copy className="h-3 w-3 opacity-60 group-hover:opacity-100" />
          </button>
        </div>
      )}
      {fullscreen && (
        <div className="absolute right-4 top-4 flex gap-2">
          <OverlayButton label="New artwork (Space)" onClick={() => useStudio.getState().generate()}>
            <Sparkles className="h-4 w-4" />
          </OverlayButton>
          {anim.enabled && (
            <OverlayButton label={anim.playing ? 'Pause (P)' : 'Play (P)'} onClick={() => useStudio.getState().setAnim({ playing: !anim.playing })}>
              {anim.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </OverlayButton>
          )}
          <OverlayButton label="Download (D)" onClick={() => useStudio.getState().setUi({ exportOpen: true })}>
            <Download className="h-4 w-4" />
          </OverlayButton>
          <OverlayButton label="Exit fullscreen (F)" onClick={toggleFullscreen}>
            <Minimize2 className="h-4 w-4" />
          </OverlayButton>
        </div>
      )}
    </>
  );
}

function OverlayButton({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} title={label} aria-label={label} className="rounded-full bg-black/50 p-2.5 text-white/85 ring-1 ring-white/15 backdrop-blur-md transition hover:bg-black/70 hover:text-white">
      {children}
    </button>
  );
}
