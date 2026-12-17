import { motion } from 'framer-motion';
import { Compass, Images, Keyboard, Settings, Wand2 } from 'lucide-react';
import { useRouter } from '@/store/router';
import { useStudio } from '@/store/studio';
import { useGallery } from '@/store/gallery';
import type { PageId } from '@/types';
import { Logo } from './Logo';
import { Tooltip } from '@/components/ui/Tooltip';

const NAV: { id: PageId; label: string; icon: typeof Wand2 }[] = [
  { id: 'create', label: 'Create', icon: Wand2 },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'gallery', label: 'My Gallery', icon: Images },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function TopNav() {
  const page = useRouter((s) => s.page);
  const go = useRouter((s) => s.go);
  const count = useGallery((s) => s.items.length);
  const setUi = useStudio((s) => s.setUi);
  return (
    <header className="relative z-40 flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-ink-950/70 px-3 backdrop-blur-xl sm:px-5">
      <button onClick={() => go('create')} className="shrink-0 rounded-lg" aria-label="ArtFlow home">
        <Logo />
      </button>
      <nav className="mx-auto flex items-center gap-1 rounded-2xl bg-white/[0.03] p-1 ring-1 ring-white/[0.06]" aria-label="Main">
        {NAV.map((n) => {
          const active = page === n.id;
          const Icon = n.icon;
          return (
            <button
              key={n.id}
              onClick={() => go(n.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors md:px-4 ${active ? 'text-white' : 'text-ink-400 hover:text-ink-100'}`}
            >
              {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-white/[0.08] ring-1 ring-white/10" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}
              <Icon className={`relative h-4 w-4 ${active ? 'text-violet-300' : ''}`} />
              <span className="relative hidden md:inline">{n.label}</span>
              {n.id === 'gallery' && count > 0 && <span className="relative hidden rounded-full bg-fuchsia-500/20 px-1.5 text-[10px] font-semibold text-fuchsia-200 lg:inline">{count}</span>}
            </button>
          );
        })}
      </nav>
      <div className="flex shrink-0 items-center gap-1">
        <Tooltip content="Keyboard shortcuts" shortcut="?" side="bottom">
          <button onClick={() => setUi({ shortcutsOpen: true })} className="hidden rounded-xl p-2.5 text-ink-400 transition hover:bg-white/5 hover:text-white sm:block" aria-label="Keyboard shortcuts">
            <Keyboard className="h-[18px] w-[18px]" />
          </button>
        </Tooltip>
      </div>
    </header>
  );
}
