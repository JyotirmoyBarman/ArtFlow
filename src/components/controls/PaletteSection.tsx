import { useMemo, useState } from 'react';
import { Copy, Shuffle } from 'lucide-react';
import { useStudio } from '@/store/studio';
import { CURATED_PALETTES, HARMONY_MODES, colorSettingsToList } from '@/palettes';
import type { ColorPalette, GradientDirection } from '@/types';
import { ColorField } from './ColorField';
import { copyText } from '@/store/actions';
import { Tooltip } from '@/components/ui/Tooltip';

const GRADIENTS: { id: GradientDirection; label: string }[] = [
  { id: 'none', label: 'Solid' },
  { id: 'radial', label: 'Radial' },
  { id: 'vertical', label: 'Vertical' },
  { id: 'horizontal', label: 'Horizontal' },
  { id: 'diagonal', label: 'Diagonal' },
];

function PaletteChip({ p, active, onClick }: { p: ColorPalette; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`group flex flex-col gap-1.5 rounded-xl p-1.5 text-left transition ${active ? 'bg-white/[0.07] ring-1 ring-violet-400/60' : 'hover:bg-white/[0.04]'}`}
      aria-label={`Apply ${p.name} palette`}
      aria-pressed={active}
    >
      <span className="flex h-6 overflow-hidden rounded-md ring-1 ring-white/10">
        <span className="w-3" style={{ background: p.background }} />
        {p.colors.slice(0, 5).map((c, i) => (
          <span key={i} className="flex-1" style={{ background: c }} />
        ))}
      </span>
      <span className="truncate px-0.5 text-[10.5px] text-ink-400 group-hover:text-ink-200">{p.name}</span>
    </button>
  );
}

export function PaletteSection() {
  const colors = useStudio((s) => s.settings.colors);
  const setColor = useStudio((s) => s.setColor);
  const setExtra = useStudio((s) => s.setExtraColor);
  const setGradient = useStudio((s) => s.setGradient);
  const applyPalette = useStudio((s) => s.applyPalette);
  const harmony = useStudio((s) => s.harmonyPalette);
  const [mode, setMode] = useState(HARMONY_MODES[0].id);
  const all = useMemo(() => [colors.background, ...colorSettingsToList(colors)], [colors]);

  return (
    <div className="space-y-4">
      {/* Current palette strip */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs text-ink-400">
            Palette · <span className="text-ink-200">{colors.paletteName}</span>
          </span>
          <div className="flex gap-1">
            <Tooltip content="Copy all HEX values">
              <button onClick={() => copyText(all.map((c) => c.toUpperCase()).join(', '), 'Palette')} className="rounded-md p-1.5 text-ink-400 hover:bg-white/5 hover:text-ink-100" aria-label="Copy palette HEX values">
                <Copy className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
            <Tooltip content="Random palette">
              <button onClick={() => harmony('random')} className="rounded-md p-1.5 text-ink-400 hover:bg-white/5 hover:text-ink-100" aria-label="Random palette">
                <Shuffle className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          </div>
        </div>
        <div className="grid grid-cols-6 gap-1.5">
          <ColorField compact label="Background" value={colors.background} onChange={(v) => setColor('background', v)} />
          <ColorField compact label="Primary" value={colors.primary} onChange={(v) => setColor('primary', v)} />
          <ColorField compact label="Secondary" value={colors.secondary} onChange={(v) => setColor('secondary', v)} />
          <ColorField compact label="Accent" value={colors.accent} onChange={(v) => setColor('accent', v)} />
          {colors.extras.slice(0, 2).map((c, i) => (
            <ColorField compact key={i} label={`Extra ${i + 1}`} value={c} onChange={(v) => setExtra(i, v)} />
          ))}
        </div>
      </div>

      <div className="space-y-0.5">
        <ColorField label="Primary" value={colors.primary} onChange={(v) => setColor('primary', v)} />
        <ColorField label="Secondary" value={colors.secondary} onChange={(v) => setColor('secondary', v)} />
        <ColorField label="Accent" value={colors.accent} onChange={(v) => setColor('accent', v)} />
        <ColorField label="Background" value={colors.background} onChange={(v) => setColor('background', v)} />
      </div>

      <div>
        <p className="mb-2 text-xs text-ink-400">Background gradient</p>
        <div className="flex flex-wrap gap-1.5">
          {GRADIENTS.map((g) => (
            <button
              key={g.id}
              onClick={() => setGradient(g.id)}
              className={`rounded-lg px-2.5 py-1 text-xs transition ${colors.gradient === g.id ? 'bg-white/10 text-white ring-1 ring-violet-400/50' : 'bg-white/[0.03] text-ink-400 hover:text-ink-200'}`}
              aria-pressed={colors.gradient === g.id}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs text-ink-400">Generate harmony</p>
        <div className="flex flex-wrap gap-1.5">
          {HARMONY_MODES.map((m) => (
            <Tooltip key={m.id} content={m.description}>
              <button
                onClick={() => {
                  setMode(m.id);
                  harmony(m.id);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs transition ${mode === m.id ? 'bg-brand-soft text-white ring-1 ring-fuchsia-400/40' : 'bg-white/[0.03] text-ink-400 hover:text-ink-200'}`}
              >
                {m.name}
              </button>
            </Tooltip>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs text-ink-400">Curated palettes</p>
        <div className="grid grid-cols-2 gap-1">
          {CURATED_PALETTES.map((p) => (
            <PaletteChip key={p.id} p={p} active={colors.paletteName === p.name} onClick={() => applyPalette(p)} />
          ))}
        </div>
      </div>
    </div>
  );
}
