import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Download, Heart, ImagePlus, Images, Pencil, RefreshCcw, Search, Shuffle, Trash2, Wand2, X } from 'lucide-react';
import { useGallery } from '@/store/gallery';
import { useRouter } from '@/store/router';
import { openInEditor } from '@/store/actions';
import { toast } from '@/store/toast';
import { getGenerator } from '@/generators';
import { importArtflowPng } from '@/engine/export';
import type { SavedArtwork } from '@/types';
import { ExportDialog } from '@/components/workspace/ExportDialog';
import { Modal } from '@/components/ui/Modal';
import { Tooltip } from '@/components/ui/Tooltip';
import { Segmented } from '@/components/ui/Segmented';
import { GeneratorIcon } from '@/components/ui/GeneratorIcon';
import { randomSeed } from '@/utils/random';

type Filter = 'all' | 'favorites';
type Sort = 'newest' | 'oldest' | 'name';

function GalleryCard({ item, onDownload, onDelete }: { item: SavedArtwork; onDownload: () => void; onDelete: () => void }) {
  const rename = useGallery((s) => s.rename);
  const toggleFav = useGallery((s) => s.toggleFavorite);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.name);
  const g = getGenerator(item.settings.generator);
  const commit = async () => {
    setEditing(false);
    if (text.trim() && text.trim() !== item.name) {
      await rename(item.id, text);
      toast.success('Artwork renamed', text.trim());
    } else setText(item.name);
  };

  return (
    <motion.article layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} className="group overflow-hidden rounded-2xl bg-white/[0.025] ring-1 ring-white/[0.07] transition hover:ring-white/15">
      <div className="relative">
        <button onClick={() => openInEditor(item.settings, item.name, item.id)} className="block w-full" aria-label={`Open ${item.name} in studio`}>
          <img src={item.thumbnail} alt={item.name} className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" draggable={false} />
        </button>
        <button onClick={() => toggleFav(item.id)} className="absolute right-2 top-2 rounded-full bg-black/50 p-2 ring-1 ring-white/10 backdrop-blur transition hover:bg-black/70" aria-label={item.favorite ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={item.favorite}>
          <Heart className={`h-4 w-4 ${item.favorite ? 'fill-fuchsia-400 text-fuchsia-400' : 'text-white/80'}`} />
        </button>
        <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[10.5px] text-white/85 ring-1 ring-white/10 backdrop-blur">
          <GeneratorIcon name={g.icon} className="h-3 w-3 text-violet-300" /> {g.short}
        </span>
      </div>
      <div className="p-3">
        {editing ? (
          <div className="flex items-center gap-1">
            <input autoFocus value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') void commit(); if (e.key === 'Escape') { setText(item.name); setEditing(false); } }} className="min-w-0 flex-1 rounded-md bg-white/5 px-2 py-1 text-sm text-ink-100 outline-none ring-1 ring-violet-400/60" aria-label="Artwork name" maxLength={80} />
            <button onMouseDown={(e) => e.preventDefault()} onClick={commit} className="rounded-md p-1 text-emerald-300" aria-label="Confirm rename">
              <Check className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <h3 className="min-w-0 flex-1 truncate font-display text-[15px] font-semibold text-ink-100">{item.name}</h3>
            <button onClick={() => setEditing(true)} className="rounded-md p-1 text-ink-500 opacity-0 transition group-hover:opacity-100 hover:text-ink-100 focus:opacity-100" aria-label="Rename artwork">
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <p className="mt-0.5 flex items-center justify-between text-[11px] text-ink-500">
          <span className="font-mono">{item.settings.seed}</span>
          <span>{new Date(item.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
        </p>
        <div className="mt-3 flex items-center gap-1">
          <button onClick={() => openInEditor(item.settings, item.name, item.id)} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/[0.06] py-1.5 text-xs font-medium text-ink-100 ring-1 ring-white/[0.08] transition hover:bg-white/10">
            <Wand2 className="h-3.5 w-3.5 text-violet-300" /> Open
          </button>
          <Tooltip content="Regenerate as a new copy from its seed">
            <button onClick={() => openInEditor(item.settings, `${item.name} (copy)`)} className="rounded-lg p-2 text-ink-400 transition hover:bg-white/5 hover:text-white" aria-label="Regenerate from seed">
              <RefreshCcw className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip content="Remix with a new seed">
            <button onClick={() => openInEditor({ ...item.settings, seed: randomSeed() }, `${item.name} (remix)`)} className="rounded-lg p-2 text-ink-400 transition hover:bg-white/5 hover:text-white" aria-label="Remix with new seed">
              <Shuffle className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip content="Download PNG">
            <button onClick={onDownload} className="rounded-lg p-2 text-ink-400 transition hover:bg-white/5 hover:text-white" aria-label="Download artwork">
              <Download className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip content="Delete">
            <button onClick={onDelete} className="rounded-lg p-2 text-ink-400 transition hover:bg-rose-500/10 hover:text-rose-300" aria-label="Delete artwork">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
        </div>
      </div>
    </motion.article>
  );
}

export function GalleryPage() {
  const items = useGallery((s) => s.items);
  const loaded = useGallery((s) => s.loaded);
  const remove = useGallery((s) => s.remove);
  const save = useGallery((s) => s.save);
  const go = useRouter((s) => s.go);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('newest');
  const [exporting, setExporting] = useState<SavedArtwork | null>(null);
  const [deleting, setDeleting] = useState<SavedArtwork | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((i) => (filter === 'all' || i.favorite) && (!q || i.name.toLowerCase().includes(q) || i.settings.seed.toLowerCase().includes(q) || i.settings.generator.includes(q)));
    return list.sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'oldest' ? a.createdAt - b.createdAt : b.updatedAt - a.updatedAt));
  }, [items, query, filter, sort]);

  const onImport = async (files: FileList | null) => {
    if (!files?.length) return;
    let ok = 0;
    for (const file of Array.from(files)) {
      try {
        const res = await importArtflowPng(file);
        if (res) {
          await save(res.settings, res.name);
          ok++;
        } else toast.error('Not an ArtFlow PNG', `${file.name} has no ArtFlow metadata.`);
      } catch {
        toast.error('Could not read file', file.name);
      }
    }
    if (ok) toast.success(`Imported ${ok} artwork${ok > 1 ? 's' : ''}`, 'Settings restored from PNG metadata.');
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-white">My Gallery</h1>
            <p className="mt-1 text-sm text-ink-400">{items.length ? `${items.length} artwork${items.length === 1 ? '' : 's'} saved on this device · no account needed` : 'Your saved artworks live here, on this device.'}</p>
          </div>
          <div className="flex items-center gap-2">
            <input ref={fileRef} type="file" accept="image/png" multiple className="hidden" onChange={(e) => void onImport(e.target.files)} />
            <Tooltip content="Re-open a PNG exported from ArtFlow">
              <button onClick={() => fileRef.current?.click()} className="flex items-center gap-2 rounded-xl bg-white/[0.05] px-3.5 py-2 text-sm text-ink-200 ring-1 ring-white/[0.08] transition hover:bg-white/10">
                <ImagePlus className="h-4 w-4" /> Import PNG
              </button>
            </Tooltip>
            <button onClick={() => go('create')} className="bg-brand flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/20">
              <Wand2 className="h-4 w-4" /> Create
            </button>
          </div>
        </div>

        {items.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, seed or style…" className="w-full rounded-xl bg-white/[0.04] py-2 pl-9 pr-8 text-sm text-ink-100 outline-none ring-1 ring-white/[0.08] placeholder:text-ink-500 focus:ring-violet-400/60" aria-label="Search gallery" />
              {query && (
                <button onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-500 hover:text-ink-200" aria-label="Clear search">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="w-56">
              <Segmented<Filter> ariaLabel="Filter" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'favorites', label: 'Favourites' }]} />
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded-xl bg-white/[0.04] px-3 py-2 text-sm text-ink-200 outline-none ring-1 ring-white/[0.08]" aria-label="Sort">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Name A–Z</option>
            </select>
          </div>
        )}

        {!loaded ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="shimmer aspect-[4/3] rounded-2xl bg-white/[0.02]" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="glass flex flex-col items-center rounded-3xl px-6 py-20 text-center">
            <div className="bg-brand-soft mb-5 rounded-2xl p-4 ring-1 ring-white/10">
              <Images className="h-8 w-8 text-violet-200" />
            </div>
            <h2 className="font-display text-xl font-semibold text-white">Your gallery is empty</h2>
            <p className="mt-2 max-w-sm text-sm text-ink-400">Press the heart (or S) in the studio to save favourites. They stay here across refreshes, with their seed and every setting.</p>
            <button onClick={() => go('create')} className="bg-brand mt-6 flex items-center gap-2 rounded-xl px-5 py-2.5 font-semibold text-white ring-1 ring-white/20">
              <Wand2 className="h-4 w-4" /> Start creating
            </button>
          </div>
        ) : shown.length === 0 ? (
          <p className="py-16 text-center text-sm text-ink-400">No artworks match your filters.</p>
        ) : (
          <motion.div layout className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <AnimatePresence>
              {shown.map((item) => (
                <GalleryCard key={item.id} item={item} onDownload={() => setExporting(item)} onDelete={() => setDeleting(item)} />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      <ExportDialog open={!!exporting} onClose={() => setExporting(null)} settings={exporting?.settings} name={exporting?.name} />
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete artwork?" subtitle="This removes it from your gallery on this device." width="max-w-md">
        {deleting && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <img src={deleting.thumbnail} alt="" className="h-16 w-24 rounded-lg object-cover ring-1 ring-white/10" />
              <div className="min-w-0">
                <p className="truncate font-medium text-ink-100">{deleting.name}</p>
                <p className="font-mono text-xs text-ink-500">seed {deleting.settings.seed}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleting(null)} className="rounded-xl px-4 py-2 text-sm text-ink-300 hover:bg-white/5">
                Cancel
              </button>
              <button
                onClick={async () => {
                  await remove(deleting.id);
                  toast.info('Artwork deleted', deleting.name);
                  setDeleting(null);
                }}
                className="rounded-xl bg-rose-500/90 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
