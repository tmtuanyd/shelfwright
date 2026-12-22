import { useCallback, useEffect, useState } from "react";
import { RequestError } from "./api";

export type Remote<T> = {
  /** The last good answer. It stays while a newer one is on its way. */
  data: T | null;
  error: RequestError | null;
  isLoading: boolean;
  retry: () => void;
};

type Settled<T> = { key: string; data: T | null; error: RequestError | null };

/**
 * Loads something named by `key`. When the key changes, the earlier request is cancelled and
 * its answer ignored, so a slow old answer can never replace a newer one.
 */
export function useRemote<T>(key: string, load: ((signal: AbortSignal) => Promise<T>) | null): Remote<T> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const requestKey = `${key}#${attempt}`;
  const isEnabled = load !== null;

  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setSettled({ key: requestKey, data, error: null });
      },
      (cause: unknown) => {
        if (controller.signal.aborted) return;
        const error = cause instanceof RequestError ? cause : new RequestError("internal", "The answer could not be read. Try again in a moment.");
        setSettled((last) => ({ key: requestKey, data: last?.data ?? null, error }));
      },
    );
    return () => controller.abort();
    // The key stands for everything `load` depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey, isEnabled]);

  const isCurrent = settled?.key === requestKey;
  return {
    data: settled?.data ?? null,
    error: isCurrent ? settled.error : null,
    isLoading: isEnabled && !isCurrent,
    retry: useCallback(() => setAttempt((count) => count + 1), []),
  };
}
