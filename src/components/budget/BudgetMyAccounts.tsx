import { useState } from 'react';
import { Eye, EyeOff, Users, Lock, Share2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useBudget } from '@/context/BudgetContext';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

export default function BudgetMyAccounts() {
  const { accounts } = useBudget();
  const [hiddenAccounts, setHiddenAccounts] = useState<Set<string>>(new Set());
  const [sharedAccounts, setSharedAccounts] = useState<Set<string>>(new Set());
  const [hideAll, setHideAll] = useState(false);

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
      {accounts.map(account => {
        const isHidden = hiddenAccounts.has(account.id);
        const isShared = sharedAccounts.has(account.id);
        const canShare = isJointType(account.type);

        return (
          <div
            key={account.id}
            className={cn(
              "bg-card border rounded-lg overflow-hidden transition-all",
              isShared ? "border-primary/30 glow-primary" : "border-border",
              isHidden && "opacity-60"
            )}
          >
            <div className="p-4 space-y-3">
              {/* Account Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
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
                  {isHidden ? '••••••' : `$${account.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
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
