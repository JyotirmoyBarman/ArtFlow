import { useEffect, useState } from 'react';
import { Check, Copy, Dices, Link2 } from 'lucide-react';
import { useStudio } from '@/store/studio';
import { copySeed, copyText, shareLink } from '@/store/actions';
import { Tooltip } from '@/components/ui/Tooltip';
import { toast } from '@/store/toast';

export function SeedControl() {
  const seed = useStudio((s) => s.settings.seed);
  const setSeed = useStudio((s) => s.setSeed);
  const newSeed = useStudio((s) => s.newSeed);
  const [text, setText] = useState(seed);
  useEffect(() => setText(seed), [seed]);
  const dirty = text.trim() !== seed && text.trim().length > 0;

  const apply = () => {
    if (!dirty) return;
    setSeed(text);
    toast.info('Artwork recreated from seed', text.trim());
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs text-ink-400">Generation seed</span>
        <span className="text-[10.5px] text-ink-500">same seed + settings = same art</span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="relative min-w-0 flex-1">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && apply()}
            spellCheck={false}
            maxLength={64}
            placeholder="Type any word…"
            className="w-full rounded-lg bg-white/[0.04] px-3 py-2 pr-9 font-mono text-[13px] tracking-wide text-ink-100 outline-none ring-1 ring-white/[0.07] transition placeholder:text-ink-500 focus:ring-violet-400/60"
            aria-label="Seed"
          />
          {dirty && (
            <button onClick={apply} className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md bg-brand p-1 text-white" aria-label="Apply seed">
              <Check className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <Tooltip content="Copy seed">
          <button onClick={copySeed} className="rounded-lg bg-white/[0.04] p-2 text-ink-300 ring-1 ring-white/[0.07] transition hover:text-white" aria-label="Copy seed">
            <Copy className="h-4 w-4" />
          </button>
        </Tooltip>
        <Tooltip content="Random seed (same settings)">
          <button onClick={newSeed} className="rounded-lg bg-white/[0.04] p-2 text-ink-300 ring-1 ring-white/[0.07] transition hover:text-white" aria-label="Random seed">
            <Dices className="h-4 w-4" />
          </button>
        </Tooltip>
        <Tooltip content="Copy share link">
          <button
            onClick={() => {
              const st = useStudio.getState();
              void copyText(shareLink(st.settings, st.name), 'Share link');
            }}
            className="rounded-lg bg-white/[0.04] p-2 text-ink-300 ring-1 ring-white/[0.07] transition hover:text-white"
            aria-label="Copy share link"
          >
            <Link2 className="h-4 w-4" />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}
