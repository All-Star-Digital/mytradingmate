import { useEffect, useRef, useCallback } from 'react';

const AUTO_LOCK_MS = 30_000; // 30 seconds

/**
 * Tracks unlocked item IDs and auto-relocks them after 30s of inactivity.
 * Call `trackUnlock(id)` when an item is unlocked.
 * Call `trackLock(id)` when manually re-locked (clears its timer).
 * `onAutoLock(id)` fires when the timer expires — you should re-lock the item there.
 */
export function useAutoLock(onAutoLock: (id: string) => void) {
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const callbackRef = useRef(onAutoLock);
  callbackRef.current = onAutoLock;

  const clearTimer = useCallback((id: string) => {
    const existing = timers.current.get(id);
    if (existing) {
      clearTimeout(existing);
      timers.current.delete(id);
    }
  }, []);

  const trackUnlock = useCallback((id: string) => {
    clearTimer(id);
    const timer = setTimeout(() => {
      timers.current.delete(id);
      callbackRef.current(id);
    }, AUTO_LOCK_MS);
    timers.current.set(id, timer);
  }, [clearTimer]);

  const trackLock = useCallback((id: string) => {
    clearTimer(id);
  }, [clearTimer]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      timers.current.forEach(t => clearTimeout(t));
      timers.current.clear();
    };
  }, []);

  return { trackUnlock, trackLock };
}

/**
 * Simpler version for a single boolean lock state (e.g. DCA, Strategies).
 * Returns a wrapper around setLocked that auto-relocks after 30s.
 */
export function useAutoLockSingle(
  isLocked: boolean,
  setLocked: (v: boolean) => void,
  onAutoLock?: () => void,
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const unlock = useCallback(() => {
    setLocked(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setLocked(true);
      onAutoLock?.();
      timerRef.current = null;
    }, AUTO_LOCK_MS);
  }, [setLocked, onAutoLock]);

  // If manually re-locked, clear timer
  useEffect(() => {
    if (isLocked && timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [isLocked]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { unlock };
}
