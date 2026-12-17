import { useEffect, useState } from 'react';
import { usePrefs } from '@/store/prefs';
import { useMediaQuery } from './useMediaQuery';

export function useReducedMotion(): boolean {
  const pref = usePrefs((s) => s.motion);
  const system = useMediaQuery('(prefers-reduced-motion: reduce)');
  const reduce = pref === 'reduce' || (pref === 'system' && system);
  const [, force] = useState(0);
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduce);
    force((n) => n + 1);
  }, [reduce]);
  return reduce;
}
