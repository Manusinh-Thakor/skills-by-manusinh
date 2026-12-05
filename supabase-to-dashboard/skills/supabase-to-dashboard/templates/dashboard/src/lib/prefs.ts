// Theme, range and page, remembered in the browser and the URL hash.
import { useCallback, useEffect, useState } from 'react';
import { isRangeKey, type RangeKey } from './range';

export type ThemeChoice = 'system' | 'light' | 'dark';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* private mode: ignore */
  }
}

export function useTheme(): [ThemeChoice, (t: ThemeChoice) => void] {
  const [theme, setTheme] = useState<ThemeChoice>(() => {
    const t = read('dash-theme');
    return t === 'light' || t === 'dark' ? t : 'system';
  });
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    write('dash-theme', theme === 'system' ? null : theme);
  }, [theme]);
  return [theme, setTheme];
}

export function useRangeKey(): [RangeKey, (k: RangeKey) => void] {
  const [key, setKey] = useState<RangeKey>(() => {
    const k = read('dash-range');
    return isRangeKey(k) ? k : '30d';
  });
  const set = useCallback((k: RangeKey) => {
    setKey(k);
    write('dash-range', k);
  }, []);
  return [key, set];
}

/** Hash routing (#/users) so the app works on any static host without server rules. */
export function useRoute(defaultPage: string): [string, (id: string) => void] {
  const get = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')) || defaultPage;
  const [page, setPage] = useState(get);
  useEffect(() => {
    const on = () => setPage(get());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = useCallback((id: string) => {
    location.hash = `/${id}`;
  }, []);
  return [page, go];
}
