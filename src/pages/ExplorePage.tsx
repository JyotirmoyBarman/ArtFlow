import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Clock, Flame, Shuffle, Sparkles, Target, Trophy } from 'lucide-react';
import { PRESETS } from '@/presets';
import { GENERATORS } from '@/generators';
import { BASE_PARAMS } from '@/generators/params';
import { CURATED_PALETTES, generatePalette, paletteToColorSettings, HARMONY_MODES } from '@/palettes';
import { defaultSettings, randomizeParams } from '@/engine/settings';
import type { ArtworkSettings } from '@/types';
import { ArtThumb } from '@/components/ui/ArtThumb';
import { GeneratorIcon } from '@/components/ui/GeneratorIcon';
import { openInEditor } from '@/store/actions';
import { useStudio } from '@/store/studio';
import { useRouter } from '@/store/router';
import { Rng } from '@/utils/random';
import { suggestName } from '@/utils/names';

const dayKey = () => new Date().toISOString().slice(0, 10);

function useDaily() {
  return useMemo(() => {
    const day = dayKey();
    const rng = new Rng('daily:' + day);
    const featured = PRESETS[Math.floor(rng.random() * PRESETS.length)];
    const gen = rng.pick(GENERATORS);
    const mode = rng.pick(HARMONY_MODES.filter((m) => m.id !== 'random'));
    const constraints = [
      `using only a ${mode.name.toLowerCase()} palette`,
      `with symmetry at the heart of it`,
      `that feels like a memory of the ocean`,
      `in exactly three colours`,
      `that would make a great album cover`,
      `inspired by the night sky`,
      `with as much negative space as possible`,
    ];
    const constraint = rng.pick(constraints);
    const seed = `DAILY-${day.replace(/-/g, '')}`;
    const challengeSettings: ArtworkSettings = {
      ...defaultSettings(gen.id, rng.pick(gen.variants).id),
      seed,
      colors: paletteToColorSettings(generatePalette(mode.id, rng.fork('pal'))),
    };
    // A handful of deterministic "fresh from the engine" examples for today.
    const examples: { settings: ArtworkSettings; name: string }[] = Array.from({ length: 8 }, (_, i) => {
      const r = rng.fork('ex' + i);
      const g = GENERATORS[(i * 5 + Math.floor(r.random() * 3)) % GENERATORS.length];
      const s: ArtworkSettings = {
        ...defaultSettings(g.id, r.pick(g.variants).id),
        seed: `${day.slice(5).replace('-', '')}-${i}${Math.floor(r.random() * 900 + 100)}`,
        colors: paletteToColorSettings(r.random() < 0.5 ? r.pick(CURATED_PALETTES) : generatePalette('random', r.fork('p')), r.pick(['radial', 'none', 'diagonal'] as const)),
        params: { ...BASE_PARAMS, ...g.defaults },
      };
      s.params = randomizeParams(s, r);
      return { settings: s, name: suggestName(s.seed, s.generator) };
    });
    return { featured, gen, constraint, challengeSettings, examples };
  }, []);
}

function SectionHeader({ icon, title, subtitle, action }: { icon: React.ReactNode; title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink-100">
          <span className="text-violet-300">{icon}</span>
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-sm text-ink-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const card = {
  hidden: { opacity: 0, y: 14 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.04, duration: 0.4 } }),
};

export function ExplorePage() {
  const daily = useDaily();
  const recents = useStudio((s) => s.recents);
  const generate = useStudio((s) => s.generate);
  const go = useRouter((s) => s.go);
  const f = daily.featured;

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-7xl space-y-14 px-4 pb-20 pt-6 sm:px-6">
        {/* Hero: featured artwork */}
        <section className="relative overflow-hidden rounded-3xl ring-1 ring-white/10">
          <ArtThumb settings={f.settings} width={1440} height={620} className="h-[360px] w-full sm:h-[440px]" alt={f.name} priority={10} />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950/95 via-ink-950/50 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10">
            <span className="mb-3 flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white ring-1 ring-white/15 backdrop-blur">
              <Flame className="h-3.5 w-3.5 text-amber-300" /> Featured today
            </span>
            <h1 className="max-w-xl font-display text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">{f.name}</h1>
            <p className="mt-2 max-w-md text-ink-200">{f.description}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={() => openInEditor(f.settings, f.name)} className="bg-brand flex items-center gap-2 rounded-xl px-5 py-2.5 font-display font-semibold text-white shadow-lg shadow-fuchsia-900/40 ring-1 ring-white/20 transition hover:brightness-110">
                Open in Studio <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  generate();
                  go('create');
                }}
                className="flex items-center gap-2 rounded-xl bg-white/10 px-5 py-2.5 font-medium text-white ring-1 ring-white/15 backdrop-blur transition hover:bg-white/15"
              >
                <Shuffle className="h-4 w-4" /> Surprise me
              </button>
            </div>
          </div>
        </section>

        {/* Daily challenge */}
        <section className="glass grid gap-6 overflow-hidden rounded-3xl p-5 sm:grid-cols-[1fr_340px] sm:p-7">
          <div className="flex flex-col justify-center">
            <span className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-fuchsia-300">
              <Trophy className="h-3.5 w-3.5" /> Daily creative challenge · {dayKey()}
            </span>
            <h2 className="font-display text-2xl font-semibold text-white sm:text-3xl">
              Make a <span className="text-gradient">{daily.gen.name}</span> piece {daily.constraint}.
            </h2>
            <p className="mt-2 text-sm text-ink-400">Everyone gets the same starting seed today. Where you take it is up to you.</p>
            <button onClick={() => openInEditor(daily.challengeSettings, `Challenge · ${dayKey()}`)} className="mt-5 flex w-fit items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-medium text-white ring-1 ring-white/15 transition hover:bg-white/15">
              <Target className="h-4 w-4 text-fuchsia-300" /> Accept challenge
            </button>
          </div>
          <button onClick={() => openInEditor(daily.challengeSettings, `Challenge · ${dayKey()}`)} className="overflow-hidden rounded-2xl ring-1 ring-white/10" aria-label="Open daily challenge">
            <ArtThumb settings={daily.challengeSettings} width={680} height={400} className="aspect-[17/10] w-full" alt="Daily challenge starting point" priority={8} />
          </button>
        </section>

        {/* Categories */}
        <section>
          <SectionHeader icon={<Sparkles className="h-5 w-5" />} title="Art categories" subtitle="Nine engines, each with its own mathematics." />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {GENERATORS.map((g, i) => {
              const s: ArtworkSettings = { ...defaultSettings(g.id), seed: `CATEGORY-${g.id.toUpperCase()}`, colors: paletteToColorSettings(CURATED_PALETTES[(i * 3) % CURATED_PALETTES.length]) };
              return (
                <motion.button key={g.id} custom={i} variants={card} initial="hidden" whileInView="show" viewport={{ once: true }} onClick={() => openInEditor(s, g.name)} className="group overflow-hidden rounded-2xl bg-white/[0.02] text-left ring-1 ring-white/[0.07] transition hover:ring-violet-400/50">
                  <ArtThumb settings={s} width={360} height={240} className="aspect-[3/2] w-full transition-transform duration-500 group-hover:scale-105" alt={g.name} />
                  <div className="p-3">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-ink-100">
                      <GeneratorIcon name={g.icon} className="h-3.5 w-3.5 text-violet-300" /> {g.name}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-ink-400">{g.description}</p>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Presets */}
        <section>
          <SectionHeader icon={<Flame className="h-5 w-5" />} title="Popular presets" subtitle="Hand-tuned starting points. Click to load into the studio." />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRESETS.map((p, i) => (
              <motion.button key={p.id} custom={i} variants={card} initial="hidden" whileInView="show" viewport={{ once: true }} onClick={() => openInEditor(p.settings, p.name)} className="group relative overflow-hidden rounded-2xl text-left ring-1 ring-white/[0.07] transition hover:ring-violet-400/50">
                <ArtThumb settings={p.settings} width={480} height={300} className="aspect-[8/5] w-full transition-transform duration-700 group-hover:scale-105" alt={p.name} />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 pt-10">
                  <p className="font-display font-semibold text-white">{p.name}</p>
                  <p className="truncate text-xs text-ink-300">{p.description}</p>
                </div>
                <div className="absolute left-2 top-2 flex gap-1">
                  {p.tags.map((t) => (
                    <span key={t} className="rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-white/80 backdrop-blur">
                      {t}
                    </span>
                  ))}
                </div>
              </motion.button>
            ))}
          </div>
        </section>

        {/* Recently generated */}
        <section>
          <SectionHeader
            icon={<Clock className="h-5 w-5" />}
            title={recents.length ? 'Recently generated' : 'Fresh from the engine'}
            subtitle={recents.length ? 'Your latest Generate results on this device.' : "Today's procedurally generated examples. Press Generate in the studio to fill this with your own."}
            action={
              recents.length > 0 ? (
                <button onClick={() => useStudio.getState().clearRecents()} className="text-xs text-ink-400 hover:text-ink-200">
                  Clear history
                </button>
              ) : undefined
            }
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {(recents.length ? recents.map((r) => ({ settings: r.settings, name: r.name })) : daily.examples).map((ex, i) => (
              <motion.button key={ex.settings.seed + i} custom={i} variants={card} initial="hidden" whileInView="show" viewport={{ once: true }} onClick={() => openInEditor(ex.settings, ex.name)} className="group overflow-hidden rounded-2xl bg-white/[0.02] text-left ring-1 ring-white/[0.07] transition hover:ring-violet-400/50">
                <ArtThumb settings={ex.settings} width={360} height={240} className="aspect-[3/2] w-full" alt={ex.name} />
                <div className="flex items-center justify-between gap-2 p-2.5">
                  <p className="truncate text-xs font-medium text-ink-200">{ex.name}</p>
                  <p className="shrink-0 font-mono text-[10px] text-ink-500">{ex.settings.seed}</p>
                </div>
              </motion.button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
