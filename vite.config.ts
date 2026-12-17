import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import netlify from '@netlify/vite-plugin';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  // Relative asset paths so the build works from any sub-path (e.g. GitHub Pages /ArtFlow/).
  base: './',
  // The Netlify plugin emulates the /api functions and Blobs storage in `npm run dev`.
  plugins: [react(), tailwindcss(), netlify()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      // Two pages: the studio and the private /admin dashboard.
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin/index.html', import.meta.url)),
      },
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/p5')) return 'p5';
          if (id.includes('node_modules/framer-motion') || id.includes('node_modules/motion-')) return 'motion';
          if (id.includes('node_modules/react')) return 'react';
          return undefined;
        },
      },
    },
  },
});
