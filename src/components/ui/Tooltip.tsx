import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { usePrefs } from '@/store/prefs';

interface Props {
  content: ReactNode;
  shortcut?: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  children: ReactElement;
  delay?: number;
}

/** Accessible hover/focus tooltip rendered in a portal. */
export function Tooltip({ content, shortcut, side = 'top', children, delay = 380 }: Props) {
  const enabled = usePrefs((s) => s.showTooltips);
  const ref = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const show = useCallback(() => {
    if (!enabled) return;
    timer.current = setTimeout(() => {
      const el = ref.current?.firstElementChild ?? ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = side === 'left' ? r.left - 8 : side === 'right' ? r.right + 8 : r.left + r.width / 2;
      const y = side === 'top' ? r.top - 8 : side === 'bottom' ? r.bottom + 8 : r.top + r.height / 2;
      setPos({ x, y });
    }, delay);
  }, [enabled, side, delay]);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setPos(null);
  }, []);

  useEffect(() => () => hide(), [hide]);

  const transform =
    side === 'top' ? 'translate(-50%, -100%)' : side === 'bottom' ? 'translate(-50%, 0)' : side === 'left' ? 'translate(-100%, -50%)' : 'translate(0, -50%)';

  return (
    <span ref={ref} className="contents" onPointerEnter={show} onPointerLeave={hide} onFocus={show} onBlur={hide} onPointerDown={hide}>
      {children}
      {createPortal(
        <AnimatePresence>
          {pos && (
            <motion.div
              role="tooltip"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.12 }}
              className="pointer-events-none fixed z-[100]"
              style={{ left: pos.x, top: pos.y }}
            >
              <div style={{ transform }} className="glass-strong flex max-w-[240px] items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-ink-100 shadow-xl shadow-black/40">
                <span>{content}</span>
                {shortcut && <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-px font-mono text-[10px] text-ink-300">{shortcut}</kbd>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </span>
  );
}
