import { useState, useCallback } from 'react';

export function useWidgetOrder(storageKey: string, defaultOrder: string[]) {
  const [order, setOrder] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        // Merge: keep saved order but add any new sections, remove stale ones
        const valid = parsed.filter(id => defaultOrder.includes(id));
        const missing = defaultOrder.filter(id => !valid.includes(id));
        return [...valid, ...missing];
      }
    } catch {}
    return defaultOrder;
  });

  const [isReordering, setIsReordering] = useState(false);

  const moveUp = useCallback((id: string) => {
    setOrder(prev => {
      const idx = prev.indexOf(id);
      if (idx <= 0) return prev;
      const next = [...prev];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
  }, [storageKey]);

  const moveDown = useCallback((id: string) => {
    setOrder(prev => {
      const idx = prev.indexOf(id);
      if (idx < 0 || idx >= prev.length - 1) return prev;
      const next = [...prev];
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
  }, [storageKey]);

  const resetOrder = useCallback(() => {
    setOrder(defaultOrder);
    localStorage.removeItem(storageKey);
  }, [storageKey, defaultOrder]);

  const reorderByDrag = useCallback((fromId: string, toId: string) => {
    setOrder(prev => {
      const fromIdx = prev.indexOf(fromId);
      const toIdx = prev.indexOf(toId);
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return prev;
      const next = [...prev];
      next.splice(fromIdx, 1);
      next.splice(toIdx, 0, fromId);
      localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
  }, [storageKey]);

  return { order, isReordering, setIsReordering, moveUp, moveDown, resetOrder, reorderByDrag };
}
