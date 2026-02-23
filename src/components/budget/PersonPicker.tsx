import { useBudget } from '@/context/BudgetContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Users } from 'lucide-react';
import { useState } from 'react';

interface PersonPickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

export default function PersonPicker({ value, onChange, label = 'Joint Payment' }: PersonPickerProps) {
  const { people, addPerson } = useBudget();
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRel, setNewRel] = useState('');

  const handleAdd = () => {
    if (!newName.trim()) return;
    addPerson({ name: newName.trim(), relationship: newRel.trim() || 'Other' });
    setNewName('');
    setNewRel('');
    setAddOpen(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {label}</Label>
        <Button type="button" variant="ghost" size="sm" className="h-6 text-xs gap-1" onClick={() => setAddOpen(true)}><Plus className="h-3 w-3" /> Add Person</Button>
      </div>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger><SelectValue placeholder="None (individual)" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="none">None (individual)</SelectItem>
          {people.map(p => (
            <SelectItem key={p.id} value={p.id}>👤 {p.name} ({p.relationship})</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Person</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Name</Label><Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g., Partner" /></div>
            <div className="space-y-2"><Label>Relationship</Label><Input value={newRel} onChange={e => setNewRel(e.target.value)} placeholder="e.g., Spouse, Housemate" /></div>
            <Button onClick={handleAdd} disabled={!newName.trim()} className="w-full">Add Person</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
