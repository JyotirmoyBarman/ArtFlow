import { memo, useCallback, useState } from 'react';
import { Info } from 'lucide-react';
import { Tooltip } from '@/components/ui/Tooltip';
import { useStudio } from '@/store/studio';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  tooltip?: string;
  onChange: (v: number) => void;
}

function format(v: number, step: number): string {
  if (step >= 1) return String(Math.round(v));
  const decimals = step >= 0.1 ? 1 : 2;
  return v.toFixed(decimals);
}

export const Slider = memo(function Slider({ label, value, min, max, step, unit, tooltip, onChange }: Props) {
  const setInteracting = useStudio((s) => s.setInteracting);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const pct = ((value - min) / (max - min)) * 100;
  const id = `slider-${label.replace(/\s+/g, '-').toLowerCase()}`;

  const end = useCallback(() => setInteracting(false), [setInteracting]);

  const commitDraft = () => {
    const n = Number(draft);
    if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, Math.round(n / step) * step)));
    setEditing(false);
  };

  return (
    <div className="group py-1.5">
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={id} className="flex items-center gap-1.5 text-[12.5px] text-ink-300 group-hover:text-ink-200">
          {label}
          {tooltip && (
            <Tooltip content={tooltip} side="right">
              <Info className="h-3 w-3 text-ink-500 hover:text-ink-300" aria-label={tooltip} tabIndex={0} />
            </Tooltip>
          )}
        </label>
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitDraft();
              if (e.key === 'Escape') setEditing(false);
            }}
            className="w-16 rounded-md bg-white/5 px-1.5 py-0.5 text-right font-mono text-xs text-ink-100 outline-none ring-1 ring-violet-400/50"
            aria-label={`${label} value`}
          />
        ) : (
          <button
            onClick={() => {
              setDraft(format(value, step));
              setEditing(true);
            }}
            className="rounded-md px-1.5 py-0.5 font-mono text-xs text-ink-200 tabular-nums transition hover:bg-white/5"
            aria-label={`Edit ${label} value`}
          >
            {format(value, step)}
            {unit && <span className="text-ink-500">{unit}</span>}
          </button>
        )}
      </div>
      <input
        id={id}
        type="range"
        className="af-range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--pct' as string]: `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={() => setInteracting(true)}
        onPointerUp={end}
        onPointerCancel={end}
        onBlur={end}
        onKeyUp={end}
      />
    </div>
  );
});
