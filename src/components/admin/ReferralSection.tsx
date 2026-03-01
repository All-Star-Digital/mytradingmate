import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Plus, Link2, Copy, Trash2, Pencil, Users, DollarSign, Percent, Gift, ToggleLeft, ToggleRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ReferralCode {
  id: string;
  code: string;
  created_by: string;
  referrer_name: string;
  referrer_email: string;
  reward_type: 'revenue_share' | 'discount';
  reward_value: number;
  discount_duration_months: number;
  is_active: boolean;
  max_uses: number | null;
  created_at: string;
  expires_at: string | null;
}

interface ReferralSignup {
  id: string;
  referral_code_id: string;
  referred_user_id: string;
  referred_email: string;
  signed_up_at: string;
  subscription_tier: string;
  total_revenue_generated: number;
  referrer_earnings: number;
  discount_applied: boolean;
}

export default function ReferralSection() {
  const { toast } = useToast();
  const [codes, setCodes] = useState<ReferralCode[]>([]);
  const [signups, setSignups] = useState<ReferralSignup[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  // Form state
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRewardType, setFormRewardType] = useState<'revenue_share' | 'discount'>('revenue_share');
  const [formRewardValue, setFormRewardValue] = useState('10');
  const [formDuration, setFormDuration] = useState('12');
  const [formMaxUses, setFormMaxUses] = useState('');
  const [formExpiresAt, setFormExpiresAt] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [{ data: codesData }, { data: signupsData }] = await Promise.all([
      supabase.from('referral_codes').select('*').order('created_at', { ascending: false }),
      supabase.from('referral_signups').select('*').order('signed_up_at', { ascending: false }),
    ]);
    if (codesData) setCodes(codesData as any);
    if (signupsData) setSignups(signupsData as any);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const generateCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'REF-';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    setFormCode(code);
  };

  const resetForm = () => {
    setFormCode(''); setFormName(''); setFormEmail('');
    setFormRewardType('revenue_share'); setFormRewardValue('10');
    setFormDuration('12'); setFormMaxUses(''); setFormExpiresAt('');
    setEditId(null);
  };

  const handleSave = async () => {
    if (!formCode || !formName) return;
    const payload: any = {
      code: formCode.toUpperCase(),
      referrer_name: formName,
      referrer_email: formEmail,
      reward_type: formRewardType,
      reward_value: parseFloat(formRewardValue) || 10,
      discount_duration_months: parseInt(formDuration) || 12,
      max_uses: formMaxUses ? parseInt(formMaxUses) : null,
      expires_at: formExpiresAt || null,
    };

    if (editId) {
      await supabase.from('referral_codes').update(payload).eq('id', editId);
      toast({ title: '✅ Code updated', description: `Referral code ${formCode} updated.` });
    } else {
      const { data: { user } } = await supabase.auth.getUser();
      payload.created_by = user?.id;
      await supabase.from('referral_codes').insert(payload);
      toast({ title: '🎉 Code created', description: `Referral code ${formCode} is ready to share.` });
    }
    setCreateOpen(false);
    resetForm();
    fetchData();
  };

  const startEdit = (c: ReferralCode) => {
    setEditId(c.id);
    setFormCode(c.code);
    setFormName(c.referrer_name);
    setFormEmail(c.referrer_email);
    setFormRewardType(c.reward_type);
    setFormRewardValue(String(c.reward_value));
    setFormDuration(String(c.discount_duration_months));
    setFormMaxUses(c.max_uses ? String(c.max_uses) : '');
    setFormExpiresAt(c.expires_at ? c.expires_at.slice(0, 10) : '');
    setCreateOpen(true);
  };

  const toggleActive = async (c: ReferralCode) => {
    await supabase.from('referral_codes').update({ is_active: !c.is_active } as any).eq('id', c.id);
    setCodes(prev => prev.map(x => x.id === c.id ? { ...x, is_active: !x.is_active } : x));
    toast({ title: c.is_active ? 'Deactivated' : 'Activated', description: `Code ${c.code} ${c.is_active ? 'deactivated' : 'activated'}.` });
  };

  const deleteCode = async (id: string) => {
    await supabase.from('referral_codes').delete().eq('id', id);
    setCodes(prev => prev.filter(c => c.id !== id));
    toast({ title: 'Deleted', description: 'Referral code removed.' });
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({ title: '📋 Copied!', description: `${code} copied to clipboard.` });
  };

  const getSignupsForCode = (codeId: string) => signups.filter(s => s.referral_code_id === codeId);
  const totalEarnings = signups.reduce((s, r) => s + Number(r.referrer_earnings), 0);
  const totalReferred = signups.length;

  return (
    <Card className="bg-card border border-border shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Link2 className="h-5 w-5 text-primary" /> Referral Program
          </CardTitle>
          <Button size="sm" className="gap-1.5" onClick={() => { resetForm(); generateCode(); setCreateOpen(true); }}>
            <Plus className="h-3.5 w-3.5" /> Create Code
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Active Codes</p>
            <p className="text-xl font-bold font-mono text-primary">{codes.filter(c => c.is_active).length}</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total Referred</p>
            <p className="text-xl font-bold font-mono text-profit">{totalReferred}</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total Earnings</p>
            <p className="text-xl font-bold font-mono text-warning">${totalEarnings.toFixed(2)}</p>
          </div>
        </div>

        {/* Codes List */}
        {loading ? (
          <p className="text-sm text-muted-foreground text-center py-4">Loading...</p>
        ) : codes.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">No referral codes yet. Create one to get started.</p>
        ) : (
          <div className="space-y-3">
            {codes.map(c => {
              const codeSignups = getSignupsForCode(c.id);
              const earnings = codeSignups.reduce((s, r) => s + Number(r.referrer_earnings), 0);
              return (
                <div key={c.id} className={cn(
                  "rounded-lg border p-4 transition-colors",
                  c.is_active ? "border-border/50 bg-card" : "border-border/30 bg-muted/30 opacity-60"
                )}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <code className="font-mono font-bold text-sm text-primary bg-primary/10 px-2 py-0.5 rounded">{c.code}</code>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyCode(c.code)}>
                        <Copy className="h-3 w-3" />
                      </Button>
                      {c.is_active ? (
                        <Badge className="bg-profit/15 text-profit text-[10px]">Active</Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">Inactive</Badge>
                      )}
                      <Badge variant="outline" className="text-[10px] gap-1">
                        {c.reward_type === 'revenue_share' ? (
                          <><Percent className="h-2.5 w-2.5" /> {c.reward_value}% Rev Share</>
                        ) : (
                          <><Gift className="h-2.5 w-2.5" /> {c.reward_value}% Discount · {c.discount_duration_months}mo</>
                        )}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleActive(c)}>
                        {c.is_active ? <ToggleRight className="h-4 w-4 text-profit" /> : <ToggleLeft className="h-4 w-4 text-muted-foreground" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(c)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => deleteCode(c.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{c.referrer_name}</span>
                    {c.referrer_email && <span>{c.referrer_email}</span>}
                    <span className="flex items-center gap-1"><Users className="h-3 w-3" /> {codeSignups.length} referred</span>
                    <span className="flex items-center gap-1"><DollarSign className="h-3 w-3" /> ${earnings.toFixed(2)} earned</span>
                    {c.max_uses && <span>{codeSignups.length}/{c.max_uses} uses</span>}
                    {c.expires_at && <span>Expires {new Date(c.expires_at).toLocaleDateString()}</span>}
                  </div>

                  {/* Signups under this code */}
                  {codeSignups.length > 0 && (
                    <div className="mt-3 space-y-1">
                      {codeSignups.map(s => (
                        <div key={s.id} className="flex items-center justify-between text-xs px-2 py-1.5 rounded bg-muted/30">
                          <div className="flex items-center gap-2">
                            <span className="text-foreground">{s.referred_email}</span>
                            <Badge variant="outline" className="text-[9px] px-1">{s.subscription_tier}</Badge>
                            {s.discount_applied && <Badge className="bg-primary/10 text-primary text-[9px] px-1">Discount</Badge>}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-muted-foreground">Rev: ${Number(s.total_revenue_generated).toFixed(2)}</span>
                            <span className="font-mono font-semibold text-profit">${Number(s.referrer_earnings).toFixed(2)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      {/* Create / Edit Dialog */}
      <Dialog open={createOpen} onOpenChange={(v) => { if (!v) resetForm(); setCreateOpen(v); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editId ? 'Edit' : 'Create'} Referral Code</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Referral Code</Label>
              <div className="flex gap-2">
                <Input value={formCode} onChange={e => setFormCode(e.target.value.toUpperCase())} placeholder="REF-XXXXXX" className="font-mono" />
                <Button variant="outline" size="sm" onClick={generateCode} type="button">Generate</Button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Referrer Name</Label>
                <Input value={formName} onChange={e => setFormName(e.target.value)} placeholder="John Doe" />
              </div>
              <div className="space-y-2">
                <Label>Referrer Email</Label>
                <Input type="email" value={formEmail} onChange={e => setFormEmail(e.target.value)} placeholder="john@example.com" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Reward Type</Label>
              <Select value={formRewardType} onValueChange={(v) => setFormRewardType(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="revenue_share">💰 Revenue Share — Referrer earns % of revenue</SelectItem>
                  <SelectItem value="discount">🎁 Discount — Referred user gets % off</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>{formRewardType === 'revenue_share' ? 'Revenue Share %' : 'Discount %'}</Label>
                <Input type="number" min="1" max="100" value={formRewardValue} onChange={e => setFormRewardValue(e.target.value)} />
              </div>
              {formRewardType === 'discount' && (
                <div className="space-y-2">
                  <Label>Discount Duration (months)</Label>
                  <Input type="number" min="1" max="36" value={formDuration} onChange={e => setFormDuration(e.target.value)} />
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Max Uses (optional)</Label>
                <Input type="number" min="1" value={formMaxUses} onChange={e => setFormMaxUses(e.target.value)} placeholder="Unlimited" />
              </div>
              <div className="space-y-2">
                <Label>Expires (optional)</Label>
                <Input type="date" value={formExpiresAt} onChange={e => setFormExpiresAt(e.target.value)} />
              </div>
            </div>

            {/* Preview */}
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
              <p className="text-xs font-semibold text-foreground mb-1">Preview</p>
              <p className="text-xs text-muted-foreground">
                {formRewardType === 'revenue_share' ? (
                  <>Referrer <strong>{formName || '—'}</strong> earns <strong>{formRewardValue}%</strong> of all revenue generated by users who sign up with code <code className="font-mono text-primary">{formCode || '—'}</code>.</>
                ) : (
                  <>Users who sign up with <code className="font-mono text-primary">{formCode || '—'}</code> get <strong>{formRewardValue}% off</strong> for <strong>{formDuration} months</strong>. Referred by <strong>{formName || '—'}</strong>.</>
                )}
              </p>
            </div>

            <Button className="w-full" onClick={handleSave} disabled={!formCode || !formName}>
              {editId ? 'Update Code' : 'Create Referral Code'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
