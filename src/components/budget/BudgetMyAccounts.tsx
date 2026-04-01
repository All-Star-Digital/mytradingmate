import { useState, useEffect } from 'react';
import { Eye, EyeOff, Users, Lock, Share2, ChevronDown, ChevronUp, Receipt, GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useBudget } from '@/context/BudgetContext';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { CURRENCIES, CURRENCY_COLORS, BankAccount } from '@/types/budget';
import { ScrollArea } from '@/components/ui/scroll-area';

const ACCOUNT_ORDER_KEY = 'budget-setup-accounts-order';

export default function BudgetMyAccounts() {
  const { accounts, transactions } = useBudget();
  const [hiddenAccounts, setHiddenAccounts] = useState<Set<string>>(new Set());
  const [sharedAccounts, setSharedAccounts] = useState<Set<string>>(new Set());
  const [expandedAccounts, setExpandedAccounts] = useState<Set<string>>(new Set());
  const [hideAll, setHideAll] = useState(false);
  const [accountOrder, setAccountOrder] = useState<string[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  // Sync order: load from localStorage, merge with current accounts
  useEffect(() => {
    if (accounts.length === 0) return;
    const saved = localStorage.getItem(ACCOUNT_ORDER_KEY);
    let savedOrder: string[] = [];
    if (saved) {
      try { savedOrder = JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    // Keep saved order for existing accounts, append new ones at end
    const accountIds = accounts.map(a => a.id);
    const ordered = savedOrder.filter(id => accountIds.includes(id));
    const newIds = accountIds.filter(id => !ordered.includes(id));
    setAccountOrder([...ordered, ...newIds]);
  }, [accounts]);

  const persistOrder = (newOrder: string[]) => {
    setAccountOrder(newOrder);
    localStorage.setItem(ACCOUNT_ORDER_KEY, JSON.stringify(newOrder));
  };

  // Sort accounts by saved order
  const sortedAccounts = [...accounts].sort((a, b) => {
    const aIdx = accountOrder.indexOf(a.id);
    const bIdx = accountOrder.indexOf(b.id);
    if (aIdx === -1 && bIdx === -1) return 0;
    if (aIdx === -1) return 1;
    if (bIdx === -1) return -1;
    return aIdx - bIdx;
  });

  const toggleExpand = (id: string) => {
    setExpandedAccounts(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getAccountTransactions = (accountId: string) => {
    return transactions
      .filter(t => t.accountId === accountId)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  };

  const toggleHide = (id: string) => {
    setHiddenAccounts(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleHideAll = () => {
    if (hideAll) {
      setHiddenAccounts(new Set());
    } else {
      setHiddenAccounts(new Set(accounts.map(a => a.id)));
    }
    setHideAll(!hideAll);
  };

  const toggleShare = (id: string) => {
    setSharedAccounts(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isJointType = (type: string) => {
    const lower = type.toLowerCase();
    return lower.includes('joint') || lower.includes('shared');
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    if (draggedId !== id) {
      setDragOverId(id);
    }
  };

  const handleDragEnd = () => {
    if (draggedId && dragOverId && draggedId !== dragOverId) {
      const newOrder = [...accountOrder];
      const draggedIdx = newOrder.indexOf(draggedId);
      const targetIdx = newOrder.indexOf(dragOverId);
      
      if (draggedIdx !== -1 && targetIdx !== -1) {
        newOrder.splice(draggedIdx, 1);
        newOrder.splice(targetIdx, 0, draggedId);
        persistOrder(newOrder);
      }
    }
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleDragLeave = () => {
    setDragOverId(null);
  };

  if (accounts.length === 0) {
    return (
      <div className="space-y-3 max-w-lg animate-fade-in">
        <div className="bg-card border border-primary/20 rounded-lg px-6 py-4 glow-primary">
          <h3 className="font-semibold text-foreground text-sm">🏦 My Accounts</h3>
        </div>
        <div className="bg-card border border-border rounded-lg p-8 text-center space-y-3">
          <p className="text-muted-foreground text-sm">No bank accounts set up yet.</p>
          <p className="text-xs text-muted-foreground">Go to My Budget Setup to add your first account.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 max-w-lg animate-fade-in">
      {/* Header */}
      <div className="bg-card border border-primary/20 rounded-lg px-6 py-4 glow-primary">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-foreground text-sm">🏦 My Accounts</h3>
          <button
            onClick={toggleHideAll}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded-md hover:bg-muted/50"
          >
            {hideAll ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {hideAll ? 'Show All' : 'Hide All'}
          </button>
        </div>
        <p className="text-xs text-muted-foreground mt-1">{accounts.length} account{accounts.length !== 1 ? 's' : ''} configured</p>
      </div>

      {/* Account Cards */}
      {sortedAccounts.map(account => {
        const isHidden = hiddenAccounts.has(account.id);
        const isShared = sharedAccounts.has(account.id);
        const canShare = isJointType(account.type);
        const isDragging = draggedId === account.id;
        const isDragOver = dragOverId === account.id;

        return (
          <div
            key={account.id}
            draggable
            onDragStart={(e) => handleDragStart(e, account.id)}
            onDragOver={(e) => handleDragOver(e, account.id)}
            onDragEnd={handleDragEnd}
            onDragLeave={handleDragLeave}
            className={cn(
              "bg-card border rounded-lg overflow-hidden transition-all cursor-move",
              isShared ? "border-primary/30 glow-primary" : "border-border",
              isHidden && "opacity-60",
              isDragging && "opacity-50 scale-95",
              isDragOver && "ring-2 ring-primary scale-105"
            )}
          >
            <div className="p-4 space-y-3">
              {/* Account Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span className="text-xl">{account.icon}</span>
                  <div>
                    <p className="font-semibold text-foreground text-sm">{account.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{account.type}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {/* Hide toggle */}
                  <button
                    onClick={() => toggleHide(account.id)}
                    className={cn(
                      "p-1.5 rounded-md transition-colors",
                      isHidden
                        ? "bg-muted text-muted-foreground hover:text-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    )}
                    title={isHidden ? 'Show account' : 'Hide account'}
                  >
                    {isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Balance */}
              <div className="bg-muted/50 border border-border rounded-lg px-4 py-3">
                <p className="text-xs text-muted-foreground mb-0.5">Balance</p>
                <p className="text-lg font-bold text-foreground">
                  {isHidden ? '••••••' : `${CURRENCIES.find(c => c.value === (account.currency || 'USD'))?.symbol || '$'}${account.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                </p>
              </div>

              {/* Share Mode for Joint Accounts */}
              {canShare && (
                <div className="flex items-center justify-between bg-primary/5 border border-primary/10 rounded-lg px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-primary" />
                    <div>
                      <Label className="text-xs font-medium cursor-pointer">Share Mode</Label>
                      <p className="text-[10px] text-muted-foreground">Enable sharing for this joint account</p>
                    </div>
                  </div>
                  <Switch
                    checked={isShared}
                    onCheckedChange={() => toggleShare(account.id)}
                  />
                </div>
              )}

              {/* Shared indicator */}
              {isShared && (
                <div className="flex items-center gap-2 text-xs text-primary bg-primary/10 rounded-lg px-3 py-2">
                  <Users className="w-3.5 h-3.5" />
                  <span>This account is in shared mode — visible to linked people</span>
                </div>
              )}

              {/* Transaction History Toggle */}
              <button
                onClick={() => toggleExpand(account.id)}
                className="w-full flex items-center justify-between text-xs text-muted-foreground hover:text-foreground transition-colors py-2 px-1 rounded-md hover:bg-muted/50"
              >
                <div className="flex items-center gap-1.5">
                  <Receipt className="w-3 h-3" />
                  <span>Transaction History ({getAccountTransactions(account.id).length})</span>
                </div>
                {expandedAccounts.has(account.id) ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {/* Transaction History List */}
              {expandedAccounts.has(account.id) && (
                <div className="border-t border-border pt-2">
                  {getAccountTransactions(account.id).length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">No transactions for this account</p>
                  ) : (
                    <ScrollArea className="h-64">
                      <div className="space-y-0.5">
                        {getAccountTransactions(account.id).map(t => (
                          <div key={t.id} className="flex items-center justify-between py-2 px-2 rounded-md hover:bg-muted/30 transition-colors">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium truncate">{t.description || t.category}</p>
                              <p className="text-[10px] text-muted-foreground">{t.category} · {t.date}</p>
                            </div>
                            <span className={cn(
                              "text-xs font-mono font-semibold ml-2",
                              t.type === 'income' ? 'text-profit' : 'text-loss',
                              CURRENCY_COLORS[t.currency || 'USD'] || ''
                            )}>
                              {t.type === 'income' ? '+' : '-'}
                              {CURRENCIES.find(c => c.value === (t.currency || 'USD'))?.symbol}
                              {t.amount.toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  )}
                </div>
              )}

              {/* Locked indicator */}
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="w-3 h-3" />
                <span>Managed in My Budget Setup</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
