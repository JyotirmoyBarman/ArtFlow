import { useEffect, useState } from 'react';
import { BadgeCheck, Wand } from 'lucide-react';
import { useStudio } from '@/store/studio';
import { Tooltip } from '@/components/ui/Tooltip';

export function ArtworkTitle() {
  const name = useStudio((s) => s.name);
  const setName = useStudio((s) => s.setName);
  const suggest = useStudio((s) => s.suggestNewName);
  const savedId = useStudio((s) => s.savedId);
  const ms = useStudio((s) => s.lastRenderMs);
  const [text, setText] = useState(name);
  useEffect(() => setText(name), [name]);
  const commit = () => {
    if (text.trim() && text !== name) setName(text.trim());
    else setText(name);
  };
  return (
    <div className="flex min-w-0 items-center gap-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') {
            setText(name);
            (e.target as HTMLInputElement).blur();
          }
        }}
        size={Math.max(6, Math.min(34, text.length + 1))}
        className="min-w-0 max-w-[60vw] truncate rounded-lg bg-transparent px-2 py-1 font-display text-lg font-semibold text-ink-100 outline-none ring-white/10 transition hover:ring-1 focus:bg-white/[0.04] focus:ring-1 focus:ring-violet-400/50"
        aria-label="Artwork name"
        maxLength={80}
      />
      <Tooltip content="Suggest a name">
        <button onClick={suggest} className="rounded-lg p-1.5 text-ink-400 transition hover:bg-white/5 hover:text-fuchsia-300" aria-label="Suggest a name">
          <Wand className="h-4 w-4" />
        </button>
      </Tooltip>
      {savedId && (
        <span className="hidden items-center gap-1 rounded-full bg-emerald-400/10 px-2 py-0.5 text-[11px] text-emerald-300 sm:flex">
          <BadgeCheck className="h-3 w-3" /> In gallery
        </span>
      )}
      {ms > 0 && <span className="hidden font-mono text-[10.5px] text-ink-500 xl:inline">rendered in {Math.round(ms)}ms</span>}
    </div>
  );
}
