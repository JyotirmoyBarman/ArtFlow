import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Download, Expand, Heart, Pause, Play, Redo2, RotateCcw, Sparkles, Undo2, Wand2 } from 'lucide-react';
import { useStudio, canRedo, canUndo } from '@/store/studio';
import { saveCurrent, toggleFullscreen } from '@/store/actions';
import { Tooltip } from '@/components/ui/Tooltip';
import { useReducedMotion } from '@/hooks/useReducedMotion';

function ToolButton({ label, shortcut, onClick, disabled, active, children, className = '' }: { label: string; shortcut?: string; onClick: () => void; disabled?: boolean; active?: boolean; children: ReactNode; className?: string }) {
  return (
    <Tooltip content={label} shortcut={shortcut}>
      <button
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        className={`flex h-10 items-center justify-center gap-2 rounded-xl px-2.5 text-sm transition disabled:opacity-30 sm:px-3 ${active ? 'bg-white/10 text-white ring-1 ring-violet-400/40' : 'text-ink-300 hover:bg-white/[0.06] hover:text-white'} ${className}`}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export function Toolbar() {
  const generate = useStudio((s) => s.generate);
  const randomize = useStudio((s) => s.randomize);
  const undo = useStudio((s) => s.undo);
  const redo = useStudio((s) => s.redo);
  const reset = useStudio((s) => s.reset);
  const hasUndo = useStudio(canUndo);
  const hasRedo = useStudio(canRedo);
  const anim = useStudio((s) => s.anim);
  const setAnim = useStudio((s) => s.setAnim);
  const savedId = useStudio((s) => s.savedId);
  const setUi = useStudio((s) => s.setUi);
  const rendering = useStudio((s) => s.rendering);
  const reduced = useReducedMotion();

  const toggleAnim = () => {
    if (!anim.enabled) setAnim({ enabled: true, playing: true, speed: reduced ? Math.min(anim.speed, 0.5) : anim.speed });
    else setAnim({ playing: !anim.playing });
  };

  return (
    <div className="glass flex items-center gap-1 rounded-2xl p-1.5 shadow-2xl shadow-black/40">
      <div className="flex items-center">
        <ToolButton label="Undo" shortcut="Ctrl Z" onClick={undo} disabled={!hasUndo}>
          <Undo2 className="h-[18px] w-[18px]" />
        </ToolButton>
        <ToolButton label="Redo" shortcut="Ctrl ⇧ Z" onClick={redo} disabled={!hasRedo}>
          <Redo2 className="h-[18px] w-[18px]" />
        </ToolButton>
        <ToolButton label="Reset parameters" onClick={reset} className="hidden sm:flex">
          <RotateCcw className="h-[18px] w-[18px]" />
        </ToolButton>
      </div>
      <span className="mx-1 hidden h-6 w-px bg-white/10 sm:block" />
      <Tooltip content="Generate a new artwork" shortcut="Space">
        <motion.button
          whileHover={reduced ? undefined : { scale: 1.03 }}
          whileTap={reduced ? undefined : { scale: 0.97 }}
          onClick={generate}
          className="bg-brand relative flex h-11 items-center gap-2 overflow-hidden rounded-xl px-4 font-display text-[15px] font-semibold text-white shadow-lg shadow-fuchsia-900/40 ring-1 ring-white/20 sm:px-6"
          aria-label="Generate new artwork"
        >
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/20 to-transparent" />
          <Sparkles className={`relative h-[18px] w-[18px] ${rendering && !reduced ? 'animate-spin-slow' : ''}`} />
          <span className="relative">Generate</span>
        </motion.button>
      </Tooltip>
      <ToolButton label="Randomize settings" shortcut="R" onClick={randomize}>
        <Wand2 className="h-[18px] w-[18px]" />
        <span className="hidden lg:inline">Randomize</span>
      </ToolButton>
      <span className="mx-1 hidden h-6 w-px bg-white/10 sm:block" />
      <div className="flex items-center">
        <ToolButton label={anim.enabled ? (anim.playing ? 'Pause animation' : 'Resume animation') : 'Animate artwork'} shortcut="P" onClick={toggleAnim} active={anim.enabled}>
          {anim.enabled && anim.playing ? <Pause className="h-[18px] w-[18px]" /> : <Play className="h-[18px] w-[18px]" />}
        </ToolButton>
        <ToolButton label={savedId ? 'Update in gallery' : 'Save to gallery'} shortcut="S" onClick={() => void saveCurrent()} active={!!savedId}>
          <Heart className={`h-[18px] w-[18px] ${savedId ? 'fill-fuchsia-400 text-fuchsia-400' : ''}`} />
        </ToolButton>
        <ToolButton label="Download PNG" shortcut="D" onClick={() => setUi({ exportOpen: true })}>
          <Download className="h-[18px] w-[18px]" />
        </ToolButton>
        <ToolButton label="Fullscreen preview" shortcut="F" onClick={toggleFullscreen} className="hidden sm:flex">
          <Expand className="h-[18px] w-[18px]" />
        </ToolButton>
      </div>
    </div>
  );
}
