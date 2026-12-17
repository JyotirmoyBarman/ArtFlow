import { useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { TopNav } from '@/components/layout/TopNav';
import { AmbientBackground } from '@/components/layout/AmbientBackground';
import { ShortcutsDialog } from '@/components/layout/ShortcutsDialog';
import { Toaster } from '@/components/ui/Toaster';
import { ExportDialog } from '@/components/workspace/ExportDialog';
import { CreatePage } from '@/pages/CreatePage';
import { ExplorePage } from '@/pages/ExplorePage';
import { GalleryPage } from '@/pages/GalleryPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { useRouter } from '@/store/router';
import { useStudio } from '@/store/studio';
import { useGallery } from '@/store/gallery';
import { readShareLink } from '@/store/actions';
import { toast } from '@/store/toast';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export default function App() {
  const page = useRouter((s) => s.page);
  const exportOpen = useStudio((s) => s.ui.exportOpen);
  const setUi = useStudio((s) => s.setUi);
  const reduced = useReducedMotion();
  useKeyboardShortcuts();

  useEffect(() => {
    void useGallery.getState().load();
    const shared = readShareLink();
    if (shared) {
      useStudio.getState().loadSettings(shared.settings, { name: shared.name });
      window.history.replaceState(null, '', '#/create');
      toast.success('Shared artwork loaded', shared.name);
    }
  }, []);

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
      <div className="flex h-full flex-col">
        <AmbientBackground />
        <TopNav />
        <div className="relative min-h-0 flex-1">
          {/* The studio stays mounted so the canvas and its state survive navigation. */}
          <div className={page === 'create' ? 'h-full' : 'hidden'}>
            <CreatePage />
          </div>
          <AnimatePresence mode="wait">
            {page !== 'create' && (
              <motion.div key={page} className="absolute inset-0" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
                {page === 'explore' && <ExplorePage />}
                {page === 'gallery' && <GalleryPage />}
                {page === 'settings' && <SettingsPage />}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <ExportDialog open={exportOpen} onClose={() => setUi({ exportOpen: false })} />
      <ShortcutsDialog />
      <Toaster />
    </MotionConfig>
  );
}
