import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import '@/styles/index.css';
import App from './App';
import { useRouter } from '@/store/router';
import { trackPageview } from '@/analytics/tracker';

trackPageview(`/${useRouter.getState().page}`);
useRouter.subscribe((s) => trackPageview(`/${s.page}`));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
