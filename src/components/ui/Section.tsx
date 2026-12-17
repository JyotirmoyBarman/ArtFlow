import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

interface Props {
  title: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  right?: ReactNode;
  children: ReactNode;
}

export function Section({ title, icon, defaultOpen = true, right, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-white/[0.05] last:border-b-0">
      <div className="flex items-center gap-2 px-4 py-3">
        <button onClick={() => setOpen(!open)} className="group flex flex-1 items-center gap-2 text-left" aria-expanded={open}>
          {icon && <span className="text-violet-300/80">{icon}</span>}
          <span className="text-[13px] font-semibold tracking-wide text-ink-100">{title}</span>
          <ChevronDown className={`ml-auto h-4 w-4 text-ink-400 transition-transform group-hover:text-ink-200 ${open ? '' : '-rotate-90'}`} />
        </button>
        {right}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }} className="overflow-hidden">
            <div className="px-4 pb-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
