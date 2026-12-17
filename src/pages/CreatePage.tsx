import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Palette, SlidersHorizontal, X } from 'lucide-react';
import { useStudio } from '@/store/studio';
import { useIsDesktop, useIsMobile } from '@/hooks/useMediaQuery';
import { StylePanel } from '@/components/workspace/StylePanel';
import { ControlPanel } from '@/components/controls/ControlPanel';
import { ArtCanvas } from '@/components/workspace/ArtCanvas';
import { Toolbar } from '@/components/workspace/Toolbar';
import { ArtworkTitle } from '@/components/workspace/ArtworkTitle';
import { Tooltip } from '@/components/ui/Tooltip';
import { GeneratorIcon } from '@/components/ui/GeneratorIcon';
import { GENERATORS } from '@/generators';

function QuickStyles() {
  const current = useStudio((s) => s.settings.generator);
  const setGenerator = useStudio((s) => s.setGenerator);
  return (
    <div className="scroll-thin -mx-3 flex shrink-0 gap-2 overflow-x-auto px-3 pb-1 pt-3" role="toolbar" aria-label="Quick style switcher">
      {GENERATORS.map((g) => {
        const active = g.id === current;
        return (
          <button key={g.id} onClick={() => setGenerator(g.id)} aria-pressed={active} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition ${active ? 'bg-brand-soft text-white ring-1 ring-violet-400/50' : 'bg-white/[0.04] text-ink-300 ring-1 ring-white/[0.07]'}`}>
            <GeneratorIcon name={g.icon} className="h-3.5 w-3.5 text-violet-300" />
            {g.short}
          </button>
        );
      })}
    </div>
  );
}

function Drawer({ open, side, onClose, children, label }: { open: boolean; side: 'left' | 'right' | 'bottom'; onClose: () => void; children: ReactNode; label: string }) {
  const initial = side === 'left' ? { x: '-100%' } : side === 'right' ? { x: '100%' } : { y: '100%' };
  const pos =
    side === 'left'
      ? 'left-0 top-0 h-full w-[320px] max-w-[88vw] rounded-r-2xl'
      : side === 'right'
        ? 'right-0 top-0 h-full w-[360px] max-w-[92vw] rounded-l-2xl'
        : 'inset-x-0 bottom-0 h-[78vh] rounded-t-3xl';
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-label={label}
            initial={initial}
            animate={{ x: 0, y: 0 }}
            exit={initial}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            className={`glass-strong absolute flex flex-col overflow-hidden shadow-2xl ${pos}`}
          >
            {side === 'bottom' && <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-white/20" />}
            <button onClick={onClose} className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-ink-400 hover:bg-white/5 hover:text-white" aria-label={`Close ${label}`}>
              <X className="h-4 w-4" />
            </button>
            <div className="min-h-0 flex-1 pt-9">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

export function CreatePage() {
  const isDesktop = useIsDesktop();
  const isMobile = useIsMobile();
  const ui = useStudio((s) => s.ui);
  const setUi = useStudio((s) => s.setUi);
  const fullscreen = ui.fullscreen;

  // On smaller screens the panels are drawers and start closed.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (!isDesktop) setUi({ leftOpen: false, rightOpen: false });
      return;
    }
    setUi({ leftOpen: isDesktop, rightOpen: isDesktop });
  }, [isDesktop, setUi]);

  const leftOpen = ui.leftOpen;
  const rightOpen = ui.rightOpen;

  return (
    <div className="flex h-full min-h-0 gap-3 p-3">
      {/* Left sidebar (desktop) */}
      {isDesktop && (
        <motion.aside
          initial={false}
          animate={{ width: leftOpen ? 288 : 0, opacity: leftOpen ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 36 }}
          className="glass min-h-0 shrink-0 overflow-hidden rounded-2xl"
          aria-hidden={!leftOpen}
        >
          <div className="h-full w-[288px]">
            <StylePanel />
          </div>
        </motion.aside>
      )}

      {/* Center workspace */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center gap-2 px-1">
          {isDesktop ? (
            <Tooltip content={leftOpen ? 'Hide styles panel' : 'Show styles panel'} side="bottom">
              <button onClick={() => setUi({ leftOpen: !leftOpen })} className="rounded-lg p-2 text-ink-400 transition hover:bg-white/5 hover:text-white" aria-label="Toggle styles panel">
                {leftOpen ? <PanelLeftClose className="h-[18px] w-[18px]" /> : <PanelLeftOpen className="h-[18px] w-[18px]" />}
              </button>
            </Tooltip>
          ) : (
            <button onClick={() => setUi({ leftOpen: true })} className="flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-ink-200 ring-1 ring-white/[0.08]" aria-label="Open styles and presets">
              <Palette className="h-3.5 w-3.5 text-violet-300" /> Styles
            </button>
          )}
          <div className="min-w-0 flex-1">
            <ArtworkTitle />
          </div>
          {isDesktop ? (
            <Tooltip content={rightOpen ? 'Hide controls' : 'Show controls'} side="bottom">
              <button onClick={() => setUi({ rightOpen: !rightOpen })} className="rounded-lg p-2 text-ink-400 transition hover:bg-white/5 hover:text-white" aria-label="Toggle controls panel">
                {rightOpen ? <PanelRightClose className="h-[18px] w-[18px]" /> : <PanelRightOpen className="h-[18px] w-[18px]" />}
              </button>
            </Tooltip>
          ) : (
            <button onClick={() => setUi({ rightOpen: true })} className="flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-ink-200 ring-1 ring-white/[0.08]" aria-label="Open creative controls">
              <SlidersHorizontal className="h-3.5 w-3.5 text-fuchsia-300" /> Controls
            </button>
          )}
        </div>

        <div className={fullscreen ? 'fixed inset-0 z-[70] bg-black' : 'relative min-h-0 flex-1'}>
          <ArtCanvas padding={isMobile ? 6 : 20} />
        </div>

        {!fullscreen && isMobile && <QuickStyles />}
        {!fullscreen && (
          <div className="flex shrink-0 justify-center pt-3">
            <Toolbar />
          </div>
        )}
      </main>

      {/* Right sidebar (desktop) */}
      {isDesktop && (
        <motion.aside
          initial={false}
          animate={{ width: rightOpen ? 332 : 0, opacity: rightOpen ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 36 }}
          className="glass min-h-0 shrink-0 overflow-hidden rounded-2xl"
          aria-hidden={!rightOpen}
        >
          <div className="h-full w-[332px]">
            <ControlPanel />
          </div>
        </motion.aside>
      )}

      {!isDesktop && (
        <>
          <Drawer open={leftOpen} side={isMobile ? 'bottom' : 'left'} onClose={() => setUi({ leftOpen: false })} label="Styles and presets">
            <StylePanel />
          </Drawer>
          <Drawer open={rightOpen} side={isMobile ? 'bottom' : 'right'} onClose={() => setUi({ rightOpen: false })} label="Creative controls">
            <ControlPanel />
          </Drawer>
        </>
      )}
    </div>
  );
}
