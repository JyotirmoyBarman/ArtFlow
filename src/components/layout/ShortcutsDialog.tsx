import { Modal } from '@/components/ui/Modal';
import { useStudio } from '@/store/studio';
import { SHORTCUTS } from '@/hooks/useKeyboardShortcuts';

export function ShortcutsDialog() {
  const open = useStudio((s) => s.ui.shortcutsOpen);
  const setUi = useStudio((s) => s.setUi);
  return (
    <Modal open={open} onClose={() => setUi({ shortcutsOpen: false })} title="Keyboard shortcuts" subtitle="Shortcuts pause while you type in a text field." width="max-w-lg">
      <ul className="divide-y divide-white/5">
        {SHORTCUTS.map((s) => (
          <li key={s.keys} className="flex items-center justify-between py-2.5 text-sm">
            <span className="text-ink-200">{s.label}</span>
            <kbd className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-xs text-ink-300">{s.keys}</kbd>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
