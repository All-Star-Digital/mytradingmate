import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAdminPaymentAccounts } from '@/hooks/useAdminPaymentAccounts';

const ACCOUNT_ICONS = ['🏦', '💳', '💰', '🏧', '💵', '🪙', '📱', '🔐'];

interface Props {
  value: string;
  onChange: (v: string) => void;
}

export default function AdminAccountPicker({ value, onChange }: Props) {
  const { accounts, addAccount, removeAccount } = useAdminPaymentAccounts();
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('🏦');

  const handleAdd = () => {
    if (!newName.trim()) return;
    addAccount(newName.trim(), newIcon);
    onChange(newName.trim());
    setNewName('');
    setNewIcon('🏦');
    setShowAdd(false);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs text-muted-foreground">Account Paid From</label>
        <button type="button" onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-0.5 text-[10px] text-primary hover:text-primary/80 transition-colors">
          <Plus className="w-3 h-3" /> Add
        </button>
      </div>
      {showAdd && (
        <div className="flex gap-1.5 items-end animate-fade-in">
          <div className="flex gap-1">
            {ACCOUNT_ICONS.slice(0, 4).map(i => (
              <button key={i} type="button" onClick={() => setNewIcon(i)}
                className={cn("w-7 h-7 rounded text-sm flex items-center justify-center border transition-colors",
                  newIcon === i ? "border-primary bg-primary/10" : "border-border hover:border-primary/40")}>
                {i}
              </button>
            ))}
          </div>
          <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Account name"
            className="flex-1 px-2.5 py-1.5 text-xs bg-muted border border-border rounded-lg text-foreground"
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAdd(); } }} />
          <button type="button" onClick={handleAdd} disabled={!newName.trim()}
            className="px-2.5 py-1.5 rounded-lg text-xs bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50">
            Add
          </button>
        </div>
      )}
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
        <option value="">— None —</option>
        {accounts.map(a => (
          <option key={a.id} value={a.name}>{a.icon} {a.name}</option>
        ))}
      </select>
    </div>
  );
}
