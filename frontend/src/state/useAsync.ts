import { useCallback, useEffect, useRef, useState } from 'react';

interface Result<T> {
  key: string;
  data?: T;
  error?: Error;
}

/** Runs `load` whenever `key` changes and aborts superseded requests. */
export function useAsync<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>({ key: '' });
  const loadRef = useRef(load);
  const runKey = `${key}#${attempt}`;

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    const controller = new AbortController();
    loadRef.current(controller.signal).then(
      (data) => !controller.signal.aborted && setResult({ key: runKey, data }),
      (error: Error) => !controller.signal.aborted && setResult({ key: runKey, error }),
    );
    return () => controller.abort();
  }, [runKey]);

  const loading = result.key !== runKey;
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return {
    loading,
    data: loading ? undefined : result.data,
    error: loading ? undefined : result.error,
    retry,
  };
}
