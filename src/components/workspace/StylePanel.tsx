import { motion } from 'framer-motion';
import { Layers, LayoutGrid, Palette as PaletteIcon } from 'lucide-react';
import { useStudio } from '@/store/studio';
import { GENERATORS, getGenerator } from '@/generators';
import { PRESETS } from '@/presets';
import { Section } from '@/components/ui/Section';
import { GeneratorIcon } from '@/components/ui/GeneratorIcon';
import { ArtThumb } from '@/components/ui/ArtThumb';
import { defaultSettings } from '@/engine/settings';
import { useMemo } from 'react';
import { toast } from '@/store/toast';

function StyleList() {
  const current = useStudio((s) => s.settings.generator);
  const setGenerator = useStudio((s) => s.setGenerator);
  return (
    <div className="space-y-1">
      {GENERATORS.map((g) => {
        const active = g.id === current;
        return (
          <button
            key={g.id}
            onClick={() => setGenerator(g.id)}
            aria-pressed={active}
            className={`group relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${active ? 'text-white' : 'text-ink-300 hover:bg-white/[0.04] hover:text-ink-100'}`}
          >
            {active && <motion.span layoutId="style-active" className="absolute inset-0 rounded-xl bg-brand-soft ring-1 ring-violet-400/40" transition={{ type: 'spring', stiffness: 450, damping: 36 }} />}
            <span className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active ? 'bg-white/15' : 'bg-white/[0.05] group-hover:bg-white/[0.08]'}`}>
              <GeneratorIcon name={g.icon} className={`h-4 w-4 ${active ? 'text-white' : 'text-violet-300/80'}`} />
            </span>
            <span className="relative min-w-0">
              <span className="block text-[13px] font-medium">{g.name}</span>
              <span className="block truncate text-[11px] text-ink-400">{g.category}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function VariantPicker() {
  const generator = useStudio((s) => s.settings.generator);
  const variant = useStudio((s) => s.settings.variant);
  const settings = useStudio((s) => s.settings);
  const setVariant = useStudio((s) => s.setVariant);
  const g = getGenerator(generator);
  // thumbnails use the current palette + seed so pattern types preview in context
  const thumbBase = useMemo(
    () => ({ ...defaultSettings(generator), seed: settings.seed, colors: settings.colors, render: settings.render }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [generator, settings.seed, settings.colors],
  );
  return (
    <div className="grid grid-cols-2 gap-2">
      {g.variants.map((v) => {
        const active = v.id === variant;
        return (
          <button key={v.id} onClick={() => setVariant(v.id)} aria-pressed={active} className={`group overflow-hidden rounded-xl text-left transition ${active ? 'ring-2 ring-violet-400/80' : 'ring-1 ring-white/[0.07] hover:ring-white/20'}`}>
            <ArtThumb settings={{ ...thumbBase, variant: v.id }} width={200} height={120} className="aspect-[5/3] w-full" alt={v.name} priority={2} />
            <span className="block px-2 py-1.5">
              <span className={`block truncate text-[11.5px] font-medium ${active ? 'text-white' : 'text-ink-200'}`}>{v.name}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function PresetGrid() {
  const load = useStudio((s) => s.loadSettings);
  return (
    <div className="grid grid-cols-2 gap-2">
      {PRESETS.map((p) => (
        <button
          key={p.id}
          onClick={() => {
            load({ ...p.settings }, { name: p.name });
            toast.info(`Preset “${p.name}” loaded`, 'Tweak anything — it’s yours now.');
          }}
          className="group relative overflow-hidden rounded-xl ring-1 ring-white/[0.07] transition hover:ring-violet-400/50"
          aria-label={`Load preset ${p.name}`}
        >
          <ArtThumb settings={p.settings} width={200} height={130} className="aspect-[3/2] w-full transition-transform duration-500 group-hover:scale-105" alt={p.name} priority={1} />
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2 pb-1.5 pt-5 text-left">
            <span className="block truncate text-[11.5px] font-medium text-white">{p.name}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

export function StylePanel() {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-white/[0.05] px-4 py-3.5">
        <h2 className="font-display text-[15px] font-semibold text-ink-100">Studio</h2>
        <p className="text-[11px] text-ink-500">Choose a style, pattern or preset</p>
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto">
        <Section title="Art Styles" icon={<PaletteIcon className="h-4 w-4" />}>
          <StyleList />
        </Section>
        <Section title="Pattern Type" icon={<Layers className="h-4 w-4" />}>
          <VariantPicker />
        </Section>
        <Section title="Presets" icon={<LayoutGrid className="h-4 w-4" />}>
          <PresetGrid />
        </Section>
      </div>
    </div>
  );
}
