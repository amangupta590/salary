import { useCallback, useRef, useState, useTransition } from "react";

/**
 * Runs expensive work inside startTransition so the UI stays responsive (stretch goal).
 */
export function useTransitionWork() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<Error | null>(null);
  const workerRef = useRef<number | null>(null);

  const run = useCallback(
    (fn: () => void) => {
      setError(null);
      startTransition(() => {
        try {
          fn();
        } catch (e) {
          setError(e instanceof Error ? e : new Error(String(e)));
        }
      });
    },
    [startTransition]
  );

  const scheduleIdle = useCallback((fn: () => void) => {
    if (typeof requestIdleCallback !== "undefined") {
      workerRef.current = requestIdleCallback(() =>
        startTransition(() => {
          try {
            fn();
          } catch (e) {
            setError(e instanceof Error ? e : new Error(String(e)));
          }
        })
      );
    } else {
      run(fn);
    }
    return () => {
      if (workerRef.current != null && typeof cancelIdleCallback !== "undefined") {
        cancelIdleCallback(workerRef.current);
      }
    };
  }, [run, startTransition]);

  return { isPending, run, scheduleIdle, error };
}
