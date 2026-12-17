import { motion } from 'framer-motion';
import { useId } from 'react';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
  ariaLabel?: string;
}

export function Segmented<T extends string>({ value, options, onChange, size = 'sm', ariaLabel }: Props<T>) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex rounded-xl bg-white/[0.04] p-1 ring-1 ring-white/[0.06]">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative flex-1 rounded-lg ${size === 'sm' ? 'px-2 py-1.5 text-xs' : 'px-3 py-2 text-sm'} font-medium transition-colors ${active ? 'text-white' : 'text-ink-400 hover:text-ink-200'}`}
          >
            {active && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-lg bg-white/[0.09] ring-1 ring-white/10" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
