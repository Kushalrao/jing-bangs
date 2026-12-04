import { DependencyList, useCallback, useEffect, useRef } from 'react';

/** What a wait is ended with when its task is called off, as `Task.sleep` throws once its task is cancelled */
const CANCELLED = Symbol('cancelled');

/** Waits `seconds`, or throws if the task is called off first */
export type Sleep = (seconds: number) => Promise<void>;

/**
 * SwiftUI's `.task(id:)`: runs when the view appears and again whenever `deps` change, the run before it called
 * off at its next wait. It is called off for good when the view goes.
 */
export function useTask(task: (sleep: Sleep) => Promise<void>, deps: DependencyList) {
  const latest = useRef(task);
  latest.current = task;

  useEffect(() => {
    let cancelled = false;
    const waits = new Map<ReturnType<typeof setTimeout>, (reason: unknown) => void>();
    const sleep: Sleep = (seconds) =>
      new Promise<void>((resolve, reject) => {
        if (cancelled) {
          reject(CANCELLED);
          return;
        }
        const timer = setTimeout(() => {
          waits.delete(timer);
          resolve();
        }, seconds * 1000);
        waits.set(timer, reject);
      });

    latest.current(sleep).catch((error: unknown) => {
      if (error !== CANCELLED) throw error;
    });

    return () => {
      cancelled = true;
      waits.forEach((reject, timer) => {
        clearTimeout(timer);
        reject(CANCELLED);
      });
      waits.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * `DispatchQueue.main.asyncAfter`: runs something after `seconds`. Whatever is still waiting when the view goes
 * is dropped.
 */
export function useAfter() {
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const waiting = timers.current;
    return () => {
      waiting.forEach(clearTimeout);
      waiting.clear();
    };
  }, []);

  return useCallback((seconds: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, seconds * 1000);
    timers.current.add(timer);
  }, []);
}

/**
 * Timing for things that appear one after another, each quicker than the last.
 * Item n starts once item n-1 has mostly landed and takes ~65% of its time.
 */
export const Stagger = {
  /** Overall speed-up applied to every staggered sequence */
  speed: 1.7,

  arrival(order: number, first = 0.42, acceleration = 0.65, lead = 0.55): { delay: number; response: number } {
    let delay = 0;
    let response = first;
    for (let i = 0; i < order; i += 1) {
      delay += response * lead;
      response *= acceleration;
    }
    return { delay: delay / Stagger.speed, response: Math.max(response / Stagger.speed, 0.1) };
  },
};
