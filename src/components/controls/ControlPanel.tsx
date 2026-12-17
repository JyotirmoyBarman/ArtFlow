import { useMemo } from 'react';
import { Blend, Clapperboard, Frame, Palette, Shapes, Sparkle, SlidersHorizontal, Wand2 } from 'lucide-react';
import { useStudio } from '@/store/studio';
import { usePrefs } from '@/store/prefs';
import { PARAM_DEFS, PARAM_GROUPS } from '@/generators/params';
import { getGenerator, usedParams } from '@/generators';
import { ASPECTS } from '@/engine/settings';
import type { ParamKey, QualityLevel } from '@/types';
import { Section } from '@/components/ui/Section';
import { Segmented } from '@/components/ui/Segmented';
import { Toggle } from '@/components/ui/Toggle';
import { Slider } from './Slider';
import { PaletteSection } from './PaletteSection';
import { SeedControl } from './SeedControl';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const GROUP_ICONS = { shapes: <Shapes className="h-4 w-4" />, particles: <Sparkle className="h-4 w-4" />, patterns: <SlidersHorizontal className="h-4 w-4" /> };

function ParamSlider({ k }: { k: ParamKey }) {
  const value = useStudio((s) => s.settings.params[k]);
  const setParam = useStudio((s) => s.setParam);
  const def = PARAM_DEFS[k];
  return <Slider label={def.label} value={value} min={def.min} max={def.max} step={def.step} unit={def.unit} tooltip={def.tooltip} onChange={(v) => setParam(k, v)} />;
}

function EffectsSection() {
  const render = useStudio((s) => s.settings.render);
  const setRender = useStudio((s) => s.setRender);
  return (
    <>
      <Slider label="Glow" value={render.glow} min={0} max={100} step={1} tooltip="Soft bloom around bright areas" onChange={(v) => setRender('glow', v)} />
      <Slider label="Film Grain" value={render.grain} min={0} max={100} step={1} tooltip="Analog texture overlay" onChange={(v) => setRender('grain', v)} />
      <Slider label="Vignette" value={render.vignette} min={0} max={100} step={1} tooltip="Darken the edges of the frame" onChange={(v) => setRender('vignette', v)} />
    </>
  );
}

function AnimationSection() {
  const anim = useStudio((s) => s.anim);
  const setAnim = useStudio((s) => s.setAnim);
  const generator = useStudio((s) => s.settings.generator);
  const mouse = usePrefs((s) => s.mouseInteraction);
  const setPref = usePrefs((s) => s.set);
  const reduced = useReducedMotion();
  const g = getGenerator(generator);
  const maxSpeed = reduced ? 0.5 : 3;
  return (
    <div className="space-y-2">
      <Toggle id="anim-toggle" checked={anim.enabled} onChange={(v) => setAnim({ enabled: v, playing: true, speed: reduced ? Math.min(anim.speed, 0.5) : anim.speed })} label="Animated art" description={g.motion} />
      {anim.enabled && (
        <>
          <Segmented
            ariaLabel="Playback"
            value={anim.playing ? 'play' : 'pause'}
            options={[
              { value: 'play', label: 'Playing' },
              { value: 'pause', label: 'Paused' },
            ]}
            onChange={(v) => setAnim({ playing: v === 'play' })}
          />
          <Slider label="Speed" value={Math.min(anim.speed, maxSpeed)} min={0.1} max={maxSpeed} step={0.05} unit="×" tooltip="Animation playback speed" onChange={(v) => setAnim({ speed: v })} />
          <Toggle id="mouse-toggle" checked={mouse && !reduced} onChange={(v) => setPref('mouseInteraction', v)} label="Mouse interaction" description="Particles flee your cursor (flow & network)" />
        </>
      )}
      {reduced && <p className="rounded-lg bg-amber-400/10 px-3 py-2 text-xs text-amber-200/90">Reduced motion is on — animation speed is limited and nothing plays automatically.</p>}
    </div>
  );
}

function CanvasSection() {
  const aspect = useStudio((s) => s.settings.aspect);
  const setAspect = useStudio((s) => s.setAspect);
  const quality = usePrefs((s) => s.quality);
  const setPref = usePrefs((s) => s.set);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-1.5">
        {ASPECTS.map((a) => {
          const active = a.id === aspect;
          const ratio = a.ratio;
          return (
            <button key={a.id} onClick={() => setAspect(a.id)} aria-pressed={active} className={`flex flex-col items-center gap-1.5 rounded-xl px-2 py-2 text-[11px] transition ${active ? 'bg-white/[0.08] text-white ring-1 ring-violet-400/50' : 'bg-white/[0.03] text-ink-400 hover:text-ink-200'}`}>
              <span className="flex h-6 items-center">
                <span className={`block rounded-[3px] border ${active ? 'border-violet-300' : 'border-ink-400'}`} style={{ width: ratio >= 1 ? 24 : 24 * ratio, height: ratio >= 1 ? 24 / ratio : 24 }} />
              </span>
              {a.id}
            </button>
          );
        })}
      </div>
      <div>
        <p className="mb-1.5 text-xs text-ink-400">Preview quality</p>
        <Segmented<QualityLevel>
          ariaLabel="Preview quality"
          value={quality}
          onChange={(v) => setPref('quality', v)}
          options={[
            { value: 'draft', label: 'Draft' },
            { value: 'standard', label: 'Standard' },
            { value: 'high', label: 'High' },
          ]}
        />
        <p className="mt-1.5 text-[11px] text-ink-500">Exports always render at full resolution.</p>
      </div>
    </div>
  );
}

export function ControlPanel() {
  const generator = useStudio((s) => s.settings.generator);
  const variant = useStudio((s) => s.settings.variant);
  const randomize = useStudio((s) => s.randomize);
  const used = useMemo(() => new Set(usedParams(generator, variant)), [generator, variant]);
  const g = getGenerator(generator);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-white/[0.05] px-4 py-3.5">
        <div>
          <h2 className="font-display text-[15px] font-semibold text-ink-100">Creative Controls</h2>
          <p className="text-[11px] text-ink-500">Tuned for {g.name}</p>
        </div>
        <button onClick={randomize} className="flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs text-ink-200 ring-1 ring-white/[0.08] transition hover:bg-white/10 hover:text-white" aria-label="Randomize parameters">
          <Wand2 className="h-3.5 w-3.5 text-fuchsia-300" /> Randomize
        </button>
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto">
        <div className="border-b border-white/[0.05] px-4 py-3.5">
          <SeedControl />
        </div>
        <Section title="Colours" icon={<Palette className="h-4 w-4" />}>
          <PaletteSection />
        </Section>
        {PARAM_GROUPS.map((grp) => {
          const keys = (Object.keys(PARAM_DEFS) as ParamKey[]).filter((k) => PARAM_DEFS[k].group === grp.id && used.has(k));
          if (!keys.length) return null;
          return (
            <Section key={grp.id} title={grp.label} icon={GROUP_ICONS[grp.id]}>
              {keys.map((k) => (
                <ParamSlider key={k} k={k} />
              ))}
            </Section>
          );
        })}
        <Section title="Effects" icon={<Blend className="h-4 w-4" />} defaultOpen={false}>
          <EffectsSection />
        </Section>
        <Section title="Animation" icon={<Clapperboard className="h-4 w-4" />} defaultOpen={false}>
          <AnimationSection />
        </Section>
        <Section title="Canvas" icon={<Frame className="h-4 w-4" />} defaultOpen={false}>
          <CanvasSection />
        </Section>
        <p className="px-4 py-4 text-[11px] leading-relaxed text-ink-500">Only the controls that shape {g.name.toLowerCase()} are shown. Switch styles to unlock others.</p>
      </div>
    </div>
  );
}
