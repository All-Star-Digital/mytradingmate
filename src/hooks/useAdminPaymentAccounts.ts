import { useState, useCallback } from 'react';

export interface AdminPaymentAccount {
  id: string;
  name: string;
  icon: string;
}

const STORAGE_KEY = 'admin-payment-accounts';

const DEFAULT_ACCOUNTS: AdminPaymentAccount[] = [
  { id: 'paypal', name: 'PayPal', icon: '💳' },
];

function loadAccounts(): AdminPaymentAccount[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return DEFAULT_ACCOUNTS;
}

export function useAdminPaymentAccounts() {
  const [accounts, setAccounts] = useState<AdminPaymentAccount[]>(loadAccounts);

  const addAccount = useCallback((name: string, icon = '🏦') => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setAccounts(prev => {
      if (prev.some(a => a.name.toLowerCase() === trimmed.toLowerCase())) return prev;
      const updated = [...prev, { id: crypto.randomUUID(), name: trimmed, icon }];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const removeAccount = useCallback((id: string) => {
    setAccounts(prev => {
      const updated = prev.filter(a => a.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  return { accounts, addAccount, removeAccount };
}
