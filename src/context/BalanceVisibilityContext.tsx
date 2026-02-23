import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface BalanceVisibilityContextType {
  hiddenAccounts: Set<string>;
  isHidden: (accountId: string) => boolean;
  toggleVisibility: (accountId: string) => void;
  hideAll: () => void;
  showAll: () => void;
  allHidden: boolean;
}

const BalanceVisibilityContext = createContext<BalanceVisibilityContextType | null>(null);

function loadHidden(): Set<string> {
  try {
    const stored = localStorage.getItem('hidden_account_balances');
    return stored ? new Set(JSON.parse(stored)) : new Set();
  } catch {
    return new Set();
  }
}

function saveHidden(set: Set<string>) {
  localStorage.setItem('hidden_account_balances', JSON.stringify([...set]));
}

export function BalanceVisibilityProvider({ children, accountIds = [] }: { children: ReactNode; accountIds?: string[] }) {
  const [hiddenAccounts, setHiddenAccounts] = useState<Set<string>>(loadHidden);

  const isHidden = useCallback((accountId: string) => hiddenAccounts.has(accountId), [hiddenAccounts]);

  const toggleVisibility = useCallback((accountId: string) => {
    setHiddenAccounts(prev => {
      const next = new Set(prev);
      if (next.has(accountId)) next.delete(accountId);
      else next.add(accountId);
      saveHidden(next);
      return next;
    });
  }, []);

  const hideAll = useCallback(() => {
    setHiddenAccounts(prev => {
      const next = new Set([...prev, ...accountIds]);
      saveHidden(next);
      return next;
    });
  }, [accountIds]);

  const showAll = useCallback(() => {
    setHiddenAccounts(() => {
      const next = new Set<string>();
      saveHidden(next);
      return next;
    });
  }, []);

  const allHidden = accountIds.length > 0 && accountIds.every(id => hiddenAccounts.has(id));

  return (
    <BalanceVisibilityContext.Provider value={{ hiddenAccounts, isHidden, toggleVisibility, hideAll, showAll, allHidden }}>
      {children}
    </BalanceVisibilityContext.Provider>
  );
}

export function useBalanceVisibility() {
  const ctx = useContext(BalanceVisibilityContext);
  if (!ctx) throw new Error('useBalanceVisibility must be used within BalanceVisibilityProvider');
  return ctx;
}
