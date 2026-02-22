import { useState, useRef } from 'react';
import { Download, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';

const STORAGE_KEYS = [
  'budget_transactions', 'budget_categories', 'budget_debts', 'budget_extra_payment',
  'budget_goals', 'budget_accounts', 'budget_subscriptions', 'budget_sub_categories', 'budget_account_types',
];

export default function DataBackup() {
  const [importOpen, setImportOpen] = useState(false);
  const [pendingData, setPendingData] = useState<Record<string, unknown> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    const data: Record<string, unknown> = {};
    STORAGE_KEYS.forEach(key => {
      const val = localStorage.getItem(key);
      if (val) data[key] = JSON.parse(val);
    });
    data._exportedAt = new Date().toISOString();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `budgetflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Backup exported', description: 'Your data has been downloaded as a JSON file.' });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (typeof parsed !== 'object' || !parsed) throw new Error('Invalid format');
        const validKeys = STORAGE_KEYS.filter(k => k in parsed);
        if (validKeys.length === 0) throw new Error('No valid budget data found');
        setPendingData(parsed);
        setImportOpen(true);
      } catch {
        toast({ title: 'Invalid file', description: 'Could not read backup data from this file.', variant: 'destructive' });
      }
    };
    reader.readAsText(file);
    if (fileRef.current) fileRef.current.value = '';
  };

  const confirmImport = () => {
    if (!pendingData) return;
    STORAGE_KEYS.forEach(key => {
      if (key in pendingData) localStorage.setItem(key, JSON.stringify(pendingData[key]));
    });
    setPendingData(null);
    setImportOpen(false);
    toast({ title: 'Data restored', description: 'Reloading to apply your backup...' });
    setTimeout(() => window.location.reload(), 800);
  };

  return (
    <>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={handleExport} title="Export backup"><Download className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" onClick={() => fileRef.current?.click()} title="Import backup"><Upload className="h-4 w-4" /></Button>
        <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleFileSelect} />
      </div>
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore Backup</DialogTitle>
            <DialogDescription>This will replace all your current data with the backup. This action cannot be undone.</DialogDescription>
          </DialogHeader>
          {pendingData && (
            <div className="text-sm text-muted-foreground space-y-1">
              {pendingData._exportedAt && <p>Exported: {new Date(pendingData._exportedAt as string).toLocaleString()}</p>}
              <p>Contains: {STORAGE_KEYS.filter(k => k in pendingData).map(k => k.replace('budget_', '')).join(', ')}</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmImport}>Replace All Data</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
