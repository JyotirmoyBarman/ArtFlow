// Tiny hash router: #/create, #/explore, #/gallery, #/settings

import { create } from 'zustand';
import type { PageId } from '@/types';

const PAGES: PageId[] = ['create', 'explore', 'gallery', 'settings'];

function parse(): PageId {
  const h = window.location.hash.replace(/^#\/?/, '').split(/[?/]/)[0];
  return (PAGES as string[]).includes(h) ? (h as PageId) : 'create';
}

interface RouterState {
  page: PageId;
  go: (p: PageId) => void;
}

export const useRouter = create<RouterState>((set) => ({
  page: parse(),
  go: (page) => {
    if (window.location.hash !== `#/${page}`) window.history.pushState(null, '', `#/${page}`);
    set({ page });
    window.scrollTo({ top: 0 });
  },
}));

window.addEventListener('popstate', () => useRouter.setState({ page: parse() }));
window.addEventListener('hashchange', () => useRouter.setState({ page: parse() }));
