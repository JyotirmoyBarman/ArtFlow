import { memo, useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { isValidHex, normalizeHex } from '@/utils/color';
import { copyText } from '@/store/actions';
import { Tooltip } from '@/components/ui/Tooltip';

interface Props {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  compact?: boolean;
}

export const ColorField = memo(function ColorField({ label, value, onChange, compact }: Props) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => {
    if (isValidHex(text)) onChange(normalizeHex(text.startsWith('#') ? text : `#${text}`));
    else setText(value);
  };

  if (compact) {
    return (
      <Tooltip content={`${label} · ${value.toUpperCase()}`}>
        <label className="relative block h-9 w-full cursor-pointer overflow-hidden rounded-lg ring-1 ring-white/10 transition hover:ring-white/30">
          <span className="absolute inset-0" style={{ background: value }} />
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="af-color absolute inset-0 h-full w-full opacity-0" aria-label={`${label} colour`} />
        </label>
      </Tooltip>
    );
  }

  return (
    <div className="flex items-center gap-2.5 py-1">
      <label className="relative h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded-lg ring-1 ring-white/15 transition hover:ring-white/40">
        <span className="absolute inset-0" style={{ background: value }} />
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="af-color absolute inset-0 h-full w-full opacity-0" aria-label={`${label} colour picker`} />
      </label>
      <span className="w-[74px] shrink-0 text-[12.5px] text-ink-300">{label}</span>
      <input
        value={text.toUpperCase()}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
        spellCheck={false}
        maxLength={7}
        className="min-w-0 flex-1 rounded-md bg-white/[0.04] px-2 py-1 font-mono text-xs text-ink-100 outline-none ring-1 ring-white/[0.06] focus:ring-violet-400/50"
        aria-label={`${label} hex value`}
      />
      <Tooltip content="Copy HEX">
        <button onClick={() => copyText(value.toUpperCase(), `${label} HEX`)} className="rounded-md p-1.5 text-ink-400 transition hover:bg-white/5 hover:text-ink-100" aria-label={`Copy ${label} HEX`}>
          <Copy className="h-3.5 w-3.5" />
        </button>
      </Tooltip>
    </div>
  );
});
