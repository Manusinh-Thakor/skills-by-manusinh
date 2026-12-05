// Tiny data hook: loading, error, retry and a short in-memory cache. No extra library needed.
import { useCallback, useEffect, useRef, useState } from 'react';

const cache = new Map<string, { at: number; value: unknown }>();
const MAX_AGE = 60_000;

export interface DataState<T> {
  data: T | undefined;
  error: Error | undefined;
  loading: boolean;
  retry: () => void;
}

export function useData<T>(key: string, load: () => Promise<T>): DataState<T> {
  const cached = cache.get(key);
  const fresh = cached && Date.now() - cached.at < MAX_AGE ? (cached.value as T) : undefined;
  const [state, setState] = useState<{ key: string; data?: T; error?: Error; loading: boolean }>({
    key,
    data: fresh,
    loading: fresh === undefined,
  });
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    const hit = cache.get(key);
    if (attempt === 0 && hit && Date.now() - hit.at < MAX_AGE) {
      setState({ key, data: hit.value as T, loading: false });
      return;
    }
    let live = true;
    setState((s) => ({ key, data: s.key === key ? s.data : undefined, loading: true }));
    loadRef.current().then(
      (value) => {
        cache.set(key, { at: Date.now(), value });
        if (live) setState({ key, data: value, loading: false });
      },
      (err: unknown) => {
        if (live) setState({ key, error: err instanceof Error ? err : new Error(String(err)), loading: false });
      },
    );
    return () => {
      live = false;
    };
  }, [key, attempt]);

  const retry = useCallback(() => {
    cache.delete(key);
    setAttempt((a) => a + 1);
  }, [key]);

  const current = state.key === key;
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : undefined,
    loading: current ? state.loading : true,
    retry,
  };
}

export function clearDataCache(): void {
  cache.clear();
}
