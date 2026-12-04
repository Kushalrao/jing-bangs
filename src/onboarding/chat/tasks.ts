import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A wait, in seconds, for the things that happen one after another (the iOS sources' `Task.sleep`). Once what
 * asked for it has gone from the screen the wait never ends, so whatever was to follow it doesn't happen.
 */
export function useSleep() {
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    const pending = timers.current;
    return () => {
      alive.current = false;
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);

  return useCallback(
    (seconds: number) =>
      new Promise<void>((resolve) => {
        if (!alive.current) return;
        const id = setTimeout(() => {
          timers.current.delete(id);
          resolve();
        }, Math.max(0, seconds) * 1000);
        timers.current.add(id);
      }),
    [],
  );
}

/**
 * State that what runs over time can read as it stands now, not as it stood when it began: the same values as a
 * ref, kept in step with what's drawn.
 */
export function useModel<T extends object>(initial: T) {
  const [state, setState] = useState(initial);
  const now = useRef(state);
  const set = useCallback((patch: Partial<T>) => {
    now.current = { ...now.current, ...patch };
    setState(now.current);
  }, []);
  return [state, now, set] as const;
}

/**
 * Which step of something timed is showing: how many whole `period`s have passed since `started` (milliseconds
 * since the epoch), at `pace` times the clock's speed. It stops counting at `last`, when one is given.
 */
export function useStep(started: number, period: number, pace = 1, last?: number) {
  const read = useCallback(
    () => Math.max(0, Math.floor((((Date.now() - started) / 1000) * pace) / period)),
    [started, period, pace],
  );
  const [step, setStep] = useState(read);

  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      const at = read();
      setStep(at);
      if (last !== undefined && at >= last) return;
      const next = started + (((at + 1) * period) / pace) * 1000 - Date.now();
      id = setTimeout(tick, Math.max(1, next));
    };
    tick();
    return () => clearTimeout(id);
  }, [read, started, period, pace, last]);

  return last === undefined ? step : Math.min(step, last);
}
