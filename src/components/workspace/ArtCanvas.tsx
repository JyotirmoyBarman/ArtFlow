import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStudio } from '@/store/studio';
import { usePrefs, IS_LOW_END } from '@/store/prefs';
import { P5Stage, type StageQuality } from '@/engine/p5Stage';
import { aspectRatio } from '@/engine/settings';
import type { QualityLevel } from '@/types';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { CanvasOverlay } from './CanvasOverlay';

function stageQuality(level: QualityLevel): StageQuality {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const cap = IS_LOW_END ? 900 : 2200;
  if (level === 'draft') return { density: 1, pixelScale: 0.6, animDensity: 1, animPixelScale: 0.4, animParticleCap: Math.min(cap, 800) };
  if (level === 'high') return { density: Math.min(dpr, 2), pixelScale: Math.min(dpr, 2), animDensity: Math.min(dpr, 1.5), animPixelScale: 0.7, animParticleCap: cap };
  return { density: Math.min(dpr, 1.5), pixelScale: 1, animDensity: 1, animPixelScale: 0.55, animParticleCap: Math.min(cap, 1600) };
}

interface Props {
  padding?: number;
}

export function ArtCanvas({ padding = 28 }: Props) {
  const areaRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<P5Stage | null>(null);
  const aspect = useStudio((s) => s.settings.aspect);
  const fullscreen = useStudio((s) => s.ui.fullscreen);
  const quality = usePrefs((s) => s.quality);
  const mouseInteraction = usePrefs((s) => s.mouseInteraction);
  const reduced = useReducedMotion();
  const [frame, setFrame] = useState<{ w: number; h: number } | null>(null);
  const [showLoader, setShowLoader] = useState(false);
  const [fps, setFps] = useState<number | null>(null);

  // Fit the artwork frame to the available area at the current aspect ratio.
  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const pad = fullscreen ? 0 : padding;
    const fit = () => {
      const r = area.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return; // hidden (e.g. another page is showing)
      const aw = Math.max(50, r.width - pad * 2);
      const ah = Math.max(50, r.height - pad * 2);
      const ratio = aspectRatio(aspect);
      let w = aw;
      let h = w / ratio;
      if (h > ah) {
        h = ah;
        w = h * ratio;
      }
      setFrame({ w: Math.floor(w), h: Math.floor(h) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(area);
    return () => ro.disconnect();
  }, [aspect, padding, fullscreen]);

  // Create the p5 stage once we know the frame size.
  const ready = frame !== null;
  useEffect(() => {
    if (!ready || !hostRef.current || stageRef.current) return;
    let loaderTimer: ReturnType<typeof setTimeout> | null = null;
    const st = useStudio.getState();
    const stage = new P5Stage(hostRef.current, st.settings, stageQuality(usePrefs.getState().quality), frame!.w, frame!.h, {
      onRenderStart: () => {
        useStudio.getState().setRendering(true);
        if (loaderTimer) clearTimeout(loaderTimer);
        loaderTimer = setTimeout(() => setShowLoader(true), 140);
      },
      onRenderEnd: (ms) => {
        if (loaderTimer) clearTimeout(loaderTimer);
        setShowLoader(false);
        useStudio.getState().setRendering(false, ms);
      },
      onFps: (f) => setFps(f),
    });
    stageRef.current = stage;
    const a = st.anim;
    stage.setAnimation(a.enabled, a.playing, a.speed);

    // Subscribe to store changes outside React to avoid re-renders.
    const unsub = useStudio.subscribe((s, prev) => {
      if (s.settings !== prev.settings) stage.setSettings(s.settings);
      if (s.interacting !== prev.interacting) stage.setDraft(s.interacting);
      if (s.renderNonce !== prev.renderNonce) stage.forceRender();
      if (s.anim !== prev.anim) {
        stage.setAnimation(s.anim.enabled, s.anim.playing, s.anim.speed);
        if (!s.anim.enabled) setFps(null);
      }
    });
    return () => {
      unsub();
      if (loaderTimer) clearTimeout(loaderTimer);
      stage.destroy();
      stageRef.current = null;
    };
  }, [ready]);

  useEffect(() => {
    if (frame) stageRef.current?.resize(frame.w, frame.h);
  }, [frame]);

  useEffect(() => {
    stageRef.current?.setQuality(stageQuality(quality));
  }, [quality]);

  useEffect(() => {
    if (stageRef.current) stageRef.current.mouseEnabled = mouseInteraction && !reduced;
  }, [mouseInteraction, reduced]);

  return (
    <div ref={areaRef} className="relative flex h-full w-full items-center justify-center">
      <motion.div
        className={`relative overflow-hidden ${fullscreen ? '' : 'rounded-2xl shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10'}`}
        style={{ width: frame?.w ?? 0, height: frame?.h ?? 0 }}
        layout={!reduced}
        transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      >
        <div ref={hostRef} className="absolute inset-0 bg-ink-900" />
        <AnimatePresence>
          {showLoader && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink-950/40 backdrop-blur-[3px]"
            >
              <div className="glass-strong flex items-center gap-3 rounded-full px-4 py-2">
                <span className="relative flex h-5 w-5">
                  <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-fuchsia-400 border-r-violet-400" />
                  <span className="absolute inset-1.5 rounded-full bg-brand opacity-80" />
                </span>
                <span className="text-sm font-medium text-ink-100">Generating…</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <CanvasOverlay fps={fps} />
      </motion.div>
    </div>
  );
}
