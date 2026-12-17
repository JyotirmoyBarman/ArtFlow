import { useEffect } from 'react';
import { useStudio } from '@/store/studio';
import { useRouter } from '@/store/router';
import { saveCurrent, toggleFullscreen } from '@/store/actions';
import { getGenerator } from '@/generators';

export const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: 'Space', label: 'Generate new artwork' },
  { keys: 'R', label: 'Randomize settings' },
  { keys: 'Ctrl / ⌘ + Z', label: 'Undo' },
  { keys: 'Ctrl / ⌘ + Shift + Z', label: 'Redo (also Ctrl + Y)' },
  { keys: 'F', label: 'Toggle fullscreen preview' },
  { keys: 'S', label: 'Save artwork to gallery' },
  { keys: 'D', label: 'Download / export PNG' },
  { keys: 'P', label: 'Play / pause animation' },
  { keys: 'N', label: 'New random seed' },
  { keys: '[  ]', label: 'Previous / next pattern type' },
  { keys: '?', label: 'Show keyboard shortcuts' },
  { keys: 'Esc', label: 'Exit fullscreen / close dialogs' },
];

function isTyping(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (el as HTMLInputElement).type;
    return !['range', 'checkbox', 'radio', 'button', 'color'].includes(type);
  }
  return false;
}

export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const st = useStudio.getState();
      const onCreate = useRouter.getState().page === 'create';
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      const dialogOpen = st.ui.exportOpen || st.ui.shortcutsOpen;

      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        st.redo();
        return;
      }
      if (mod || e.altKey) return;

      if (e.key === 'Escape') {
        if (st.ui.fullscreen) toggleFullscreen();
        return;
      }
      if (e.key === '?') {
        st.setUi({ shortcutsOpen: !st.ui.shortcutsOpen });
        return;
      }
      if (dialogOpen || !onCreate) return;

      switch (key) {
        case ' ':
          e.preventDefault();
          st.generate();
          break;
        case 'r':
          st.randomize();
          break;
        case 'f':
          toggleFullscreen();
          break;
        case 's':
          e.preventDefault();
          void saveCurrent();
          break;
        case 'd':
          st.setUi({ exportOpen: true });
          break;
        case 'n':
          st.newSeed();
          break;
        case 'p':
          if (!st.anim.enabled) st.setAnim({ enabled: true, playing: true });
          else st.setAnim({ playing: !st.anim.playing });
          break;
        case '[':
        case ']': {
          const g = getGenerator(st.settings.generator);
          const i = g.variants.findIndex((v) => v.id === st.settings.variant);
          const n = g.variants.length;
          st.setVariant(g.variants[(i + (key === ']' ? 1 : -1) + n) % n].id);
          break;
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Keep fullscreen state in sync if the user exits browser fullscreen with the system UI.
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement && useStudio.getState().ui.fullscreen) useStudio.getState().setUi({ fullscreen: false });
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);
}
