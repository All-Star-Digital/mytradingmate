import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useToast } from '@/hooks/use-toast';
import { Plus, Link2, Copy, Trash2, Pencil, Users, DollarSign, Percent, Gift, ToggleLeft, ToggleRight, MessageSquare, MapPin, Globe, Building2, Phone, Mail, CalendarIcon, ExternalLink, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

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
  starts_at: string | null;
  expires_at: string | null;
  company: string;
  phone: string;
  location_country: string;
  location_state: string;
  how_found_me: string;
  notes: string;
  website: string;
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

interface ReferralNote {
  id: string;
  referral_code_id: string;
  note: string;
  created_by: string;
  created_at: string;
}

export default function ReferralSection() {
  const { toast } = useToast();
  const [codes, setCodes] = useState<ReferralCode[]>([]);
  const [signups, setSignups] = useState<ReferralSignup[]>([]);
  const [allNotes, setAllNotes] = useState<ReferralNote[]>([]);
  const [discoverySources, setDiscoverySources] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [notesDialogId, setNotesDialogId] = useState<string | null>(null);
  const [newNote, setNewNote] = useState('');
  const [newSource, setNewSource] = useState('');
  const [showAddSource, setShowAddSource] = useState(false);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);

  // Form state
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formCompany, setFormCompany] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formWebsite, setFormWebsite] = useState('');
  const [formCountry, setFormCountry] = useState('');
  const [formState, setFormState] = useState('');
  const [formHowFound, setFormHowFound] = useState('');
  const [formRewardType, setFormRewardType] = useState<'revenue_share' | 'discount'>('revenue_share');
  const [formRewardValue, setFormRewardValue] = useState('10');
  const [formDuration, setFormDuration] = useState('12');
  const [formMaxUses, setFormMaxUses] = useState('');
  const [formStartsAt, setFormStartsAt] = useState<Date | undefined>(new Date());
  const [formExpiresAt, setFormExpiresAt] = useState<Date | undefined>(undefined);
  const [formNotes, setFormNotes] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [{ data: codesData }, { data: signupsData }, { data: notesData }, { data: sourcesData }] = await Promise.all([
      supabase.from('referral_codes').select('*').order('created_at', { ascending: false }),
      supabase.from('referral_signups').select('*').order('signed_up_at', { ascending: false }),
      supabase.from('referral_notes').select('*').order('created_at', { ascending: false }),
      supabase.from('referral_discovery_sources').select('*').order('label'),
    ]);
    if (codesData) setCodes(codesData as any);
    if (signupsData) setSignups(signupsData as any);
    if (notesData) setAllNotes(notesData as any);
    if (sourcesData) setDiscoverySources(sourcesData.map((s: any) => s.label));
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
    setFormCode(''); setFormName(''); setFormEmail(''); setFormCompany('');
    setFormPhone(''); setFormWebsite(''); setFormCountry(''); setFormState('');
    setFormHowFound(''); setFormRewardType('revenue_share'); setFormRewardValue('10');
    setFormDuration('12'); setFormMaxUses(''); setFormStartsAt(new Date()); setFormExpiresAt(undefined); setFormNotes('');
    setEditId(null);
  };

  const handleSave = async () => {
    if (!formCode || !formName) return;
    const { data: { user } } = await supabase.auth.getUser();
    const payload: any = {
      code: formCode.toUpperCase(),
      referrer_name: formName,
      referrer_email: formEmail,
      company: formCompany,
      phone: formPhone,
      website: formWebsite,
      location_country: formCountry,
      location_state: formState,
      how_found_me: formHowFound,
      reward_type: formRewardType,
      reward_value: parseFloat(formRewardValue) || 10,
      discount_duration_months: parseInt(formDuration) || 12,
      max_uses: formMaxUses ? parseInt(formMaxUses) : null,
      starts_at: formStartsAt ? formStartsAt.toISOString() : new Date().toISOString(),
      expires_at: formExpiresAt ? formExpiresAt.toISOString() : null,
      notes: formNotes,
    };

    if (editId) {
      await supabase.from('referral_codes').update(payload).eq('id', editId);
      toast({ title: '✅ Code updated', description: `Referral code ${formCode} updated.` });
    } else {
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
    setFormCompany(c.company || '');
    setFormPhone(c.phone || '');
    setFormWebsite(c.website || '');
    setFormCountry(c.location_country || '');
    setFormState(c.location_state || '');
    setFormHowFound(c.how_found_me || '');
    setFormRewardType(c.reward_type);
    setFormRewardValue(String(c.reward_value));
    setFormDuration(String(c.discount_duration_months));
    setFormMaxUses(c.max_uses ? String(c.max_uses) : '');
    setFormStartsAt(c.starts_at ? new Date(c.starts_at) : new Date());
    setFormExpiresAt(c.expires_at ? new Date(c.expires_at) : undefined);
    setFormNotes(c.notes || '');
    setCreateOpen(true);
  };

  const duplicateForCampaign = (c: ReferralCode) => {
    // Pre-fill form with same referrer details but new code for a different campaign
    setEditId(null);
    generateCode();
    setFormName(c.referrer_name);
    setFormEmail(c.referrer_email);
    setFormCompany(c.company || '');
    setFormPhone(c.phone || '');
    setFormWebsite(c.website || '');
    setFormCountry(c.location_country || '');
    setFormState(c.location_state || '');
    setFormHowFound(c.how_found_me || '');
    setFormRewardType('revenue_share');
    setFormRewardValue('10');
    setFormDuration('12');
    setFormMaxUses('');
    setFormStartsAt(new Date());
    setFormExpiresAt(undefined);
    setFormNotes('');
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

  const addNote = async (codeId: string) => {
    if (!newNote.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('referral_notes').insert({
      referral_code_id: codeId,
      note: newNote.trim(),
      created_by: user?.id,
    } as any);
    setNewNote('');
    fetchData();
  };

  const deleteNote = async (noteId: string) => {
    await supabase.from('referral_notes').delete().eq('id', noteId);
    setAllNotes(prev => prev.filter(n => n.id !== noteId));
  };

  const addDiscoverySource = async () => {
    if (!newSource.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('referral_discovery_sources').insert({
      label: newSource.trim(),
      created_by: user?.id,
    } as any);
    setDiscoverySources(prev => [...prev, newSource.trim()].sort());
    setFormHowFound(newSource.trim());
    setNewSource('');
    setShowAddSource(false);
  };

  const getSignupsForCode = (codeId: string) => signups.filter(s => s.referral_code_id === codeId);
  const getNotesForCode = (codeId: string) => allNotes.filter(n => n.referral_code_id === codeId);
  const totalEarnings = signups.reduce((s, r) => s + Number(r.referrer_earnings), 0);
  const totalReferred = signups.length;

  const defaultSources = ['Google Search', 'Social Media', 'YouTube', 'Word of Mouth', 'Blog / Article', 'Podcast', 'Conference / Event', 'Cold Outreach', 'Existing Client', 'Partner Referral', 'Advertisement', 'Other'];
  const allSources = [...new Set([...defaultSources, ...discoverySources])].sort();

  // Group codes by referrer name for display
  const referrerGroups = codes.reduce((acc, c) => {
    const key = c.referrer_name || 'Unknown';
    if (!acc[key]) acc[key] = [];
    acc[key].push(c);
    return acc;
  }, {} as Record<string, ReferralCode[]>);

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

        {/* Codes List - grouped by referrer */}
        {loading ? (
          <p className="text-sm text-muted-foreground text-center py-4">Loading...</p>
        ) : codes.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">No referral codes yet. Create one to get started.</p>
        ) : (
          <div className="space-y-4">
            {Object.entries(referrerGroups).map(([referrerName, referrerCodes]) => (
              <div key={referrerName} className="space-y-2">
                {/* Referrer Header */}
                <div className="flex items-center gap-2 px-1">
                  <span className="text-sm font-semibold text-foreground">{referrerName}</span>
                  {referrerCodes[0]?.company && <span className="text-xs text-muted-foreground">· {referrerCodes[0].company}</span>}
                  <Badge variant="secondary" className="text-[10px]">{referrerCodes.length} code{referrerCodes.length > 1 ? 's' : ''}</Badge>
                </div>

                {referrerCodes.map(c => {
                  const codeSignups = getSignupsForCode(c.id);
                  const codeNotes = getNotesForCode(c.id);
                  const earnings = codeSignups.reduce((s, r) => s + Number(r.referrer_earnings), 0);
                  const isExpanded = expandedCard === c.id;

                  return (
                    <div key={c.id} className={cn(
                      "rounded-lg border transition-colors",
                      c.is_active ? "border-border/50 bg-card" : "border-border/30 bg-muted/30 opacity-60"
                    )}>
                      {/* Top bar */}
                      <div className="flex items-center justify-between p-3 pb-2 cursor-pointer" onClick={() => setExpandedCard(isExpanded ? null : c.id)}>
                        <div className="flex items-center gap-2 flex-wrap">
                          <code className="font-mono font-bold text-sm text-primary bg-primary/10 px-2 py-0.5 rounded">{c.code}</code>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); copyCode(c.code); }}>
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
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                            <Users className="h-2.5 w-2.5" /> {codeSignups.length}
                          </span>
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                            <DollarSign className="h-2.5 w-2.5" /> ${earnings.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-7 w-7 relative" onClick={() => { setNotesDialogId(c.id); setNewNote(''); }}>
                            <MessageSquare className="h-3.5 w-3.5" />
                            {codeNotes.length > 0 && <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-primary text-[8px] text-primary-foreground flex items-center justify-center">{codeNotes.length}</span>}
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => duplicateForCampaign(c)} title="Create new code for same referrer">
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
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

                      {/* Referrer Details Grid - always visible */}
                      <div className="px-3 pb-3">
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                          {c.referrer_email && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Mail className="h-3 w-3 shrink-0 text-primary/60" />
                              <span className="truncate">{c.referrer_email}</span>
                            </div>
                          )}
                          {c.company && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Building2 className="h-3 w-3 shrink-0 text-primary/60" />
                              <span className="truncate">{c.company}</span>
                            </div>
                          )}
                          {c.phone && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Phone className="h-3 w-3 shrink-0 text-primary/60" />
                              <span>{c.phone}</span>
                            </div>
                          )}
                          {c.website && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <ExternalLink className="h-3 w-3 shrink-0 text-primary/60" />
                              <a href={c.website.startsWith('http') ? c.website : `https://${c.website}`} target="_blank" rel="noopener noreferrer" className="truncate hover:text-primary transition-colors" onClick={(e) => e.stopPropagation()}>
                                {c.website.replace(/^https?:\/\//, '')}
                              </a>
                            </div>
                          )}
                          {(c.location_country || c.location_state) && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <MapPin className="h-3 w-3 shrink-0 text-primary/60" />
                              <span>{[c.location_state, c.location_country].filter(Boolean).join(', ')}</span>
                            </div>
                          )}
                          {c.how_found_me && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Globe className="h-3 w-3 shrink-0 text-primary/60" />
                              <span>{c.how_found_me}</span>
                            </div>
                          )}
                          {/* Date range */}
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground col-span-2">
                            <CalendarIcon className="h-3 w-3 shrink-0 text-primary/60" />
                            <span>
                              {c.starts_at ? format(new Date(c.starts_at), 'MMM d, yyyy') : format(new Date(c.created_at), 'MMM d, yyyy')}
                              {c.expires_at ? ` → ${format(new Date(c.expires_at), 'MMM d, yyyy')}` : ' → No end date'}
                            </span>
                          </div>
                          {c.max_uses && (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Users className="h-3 w-3 shrink-0 text-primary/60" />
                              <span>{codeSignups.length}/{c.max_uses} uses</span>
                            </div>
                          )}
                        </div>

                        {/* Initial notes preview */}
                        {c.notes && (
                          <p className="text-[11px] text-muted-foreground mt-2 italic line-clamp-2 bg-muted/30 rounded px-2 py-1">📝 {c.notes}</p>
                        )}
                      </div>

                      {/* Expanded: signups */}
                      {isExpanded && codeSignups.length > 0 && (
                        <div className="px-3 pb-3 space-y-1 border-t border-border/30 pt-2">
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">Referred Users</p>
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
            ))}
          </div>
        )}
      </CardContent>

      {/* Create / Edit Dialog */}
      <Dialog open={createOpen} onOpenChange={(v) => { if (!v) resetForm(); setCreateOpen(v); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? 'Edit' : 'Create'} Referral Code</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Code */}
            <div className="space-y-2">
              <Label>Referral Code</Label>
              <div className="flex gap-2">
                <Input value={formCode} onChange={e => setFormCode(e.target.value.toUpperCase())} placeholder="REF-XXXXXX" className="font-mono" />
                <Button variant="outline" size="sm" onClick={generateCode} type="button">Generate</Button>
              </div>
            </div>

            {/* Referrer Info */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Referrer Name *</Label>
                <Input value={formName} onChange={e => setFormName(e.target.value)} placeholder="John Doe" />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={formEmail} onChange={e => setFormEmail(e.target.value)} placeholder="john@example.com" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Company / Business</Label>
                <Input value={formCompany} onChange={e => setFormCompany(e.target.value)} placeholder="Acme Corp" />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input type="tel" value={formPhone} onChange={e => setFormPhone(e.target.value)} placeholder="+1 555 123 4567" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Website</Label>
              <Input value={formWebsite} onChange={e => setFormWebsite(e.target.value)} placeholder="https://example.com" />
            </div>

            {/* Location */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Country</Label>
                <Input value={formCountry} onChange={e => setFormCountry(e.target.value)} placeholder="USA" />
              </div>
              <div className="space-y-2">
                <Label>State / Region</Label>
                <Input value={formState} onChange={e => setFormState(e.target.value)} placeholder="New York" />
              </div>
            </div>

            {/* How Found Me */}
            <div className="space-y-2">
              <Label>How Did They Find Me?</Label>
              {!showAddSource ? (
                <div className="flex gap-2">
                  <Select value={formHowFound} onValueChange={setFormHowFound}>
                    <SelectTrigger><SelectValue placeholder="Select source..." /></SelectTrigger>
                    <SelectContent>
                      {allSources.map(s => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="sm" onClick={() => setShowAddSource(true)} type="button">
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Input value={newSource} onChange={e => setNewSource(e.target.value)} placeholder="New source..." autoFocus />
                  <Button size="sm" onClick={addDiscoverySource} type="button">Add</Button>
                  <Button variant="ghost" size="sm" onClick={() => { setShowAddSource(false); setNewSource(''); }} type="button">Cancel</Button>
                </div>
              )}
            </div>

            {/* Reward */}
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

            {/* Max Uses */}
            <div className="space-y-2">
              <Label>Max Uses (optional)</Label>
              <Input type="number" min="1" value={formMaxUses} onChange={e => setFormMaxUses(e.target.value)} placeholder="Unlimited" />
            </div>

            {/* Date Range with Calendars */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !formStartsAt && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formStartsAt ? format(formStartsAt, 'PPP') : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={formStartsAt} onSelect={setFormStartsAt} initialFocus className={cn("p-3 pointer-events-auto")} />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label>End Date (optional)</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !formExpiresAt && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formExpiresAt ? format(formExpiresAt, 'PPP') : <span>No end date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={formExpiresAt} onSelect={setFormExpiresAt} initialFocus className={cn("p-3 pointer-events-auto")} />
                  </PopoverContent>
                </Popover>
                {formExpiresAt && (
                  <Button variant="ghost" size="sm" className="text-xs h-6" onClick={() => setFormExpiresAt(undefined)}>Clear end date</Button>
                )}
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label>Initial Notes</Label>
              <Textarea value={formNotes} onChange={e => setFormNotes(e.target.value)} placeholder="Any notes about this referrer or campaign..." rows={3} />
            </div>

            {/* Preview */}
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
              <p className="text-xs font-semibold text-foreground mb-1">Preview</p>
              <p className="text-xs text-muted-foreground">
                {formRewardType === 'revenue_share' ? (
                  <>Referrer <strong>{formName || '—'}</strong>{formCompany ? ` (${formCompany})` : ''} earns <strong>{formRewardValue}%</strong> of all revenue generated by users who sign up with code <code className="font-mono text-primary">{formCode || '—'}</code>.</>
                ) : (
                  <>Users who sign up with <code className="font-mono text-primary">{formCode || '—'}</code> get <strong>{formRewardValue}% off</strong> for <strong>{formDuration} months</strong>. Referred by <strong>{formName || '—'}</strong>{formCompany ? ` (${formCompany})` : ''}.</>
                )}
                {formStartsAt && <> Starting {format(formStartsAt, 'MMM d, yyyy')}</>}
                {formExpiresAt && <>, ending {format(formExpiresAt, 'MMM d, yyyy')}</>}
                .
              </p>
            </div>

            <Button className="w-full" onClick={handleSave} disabled={!formCode || !formName}>
              {editId ? 'Update Code' : 'Create Referral Code'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Notes Dialog */}
      <Dialog open={!!notesDialogId} onOpenChange={(v) => { if (!v) setNotesDialogId(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-primary" />
              Notes — {codes.find(c => c.id === notesDialogId)?.code}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            {notesDialogId && getNotesForCode(notesDialogId).length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-2">No notes yet.</p>
            )}
            {notesDialogId && getNotesForCode(notesDialogId).map(n => (
              <div key={n.id} className="rounded-lg bg-muted/40 p-3 space-y-1">
                <p className="text-sm text-foreground">{n.note}</p>
                <div className="flex items-center justify-between">
                  <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                    <Clock className="h-2.5 w-2.5" />
                    {new Date(n.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })} · {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  <Button variant="ghost" size="icon" className="h-5 w-5 text-muted-foreground hover:text-destructive" onClick={() => deleteNote(n.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
            {/* Add note */}
            <div className="flex gap-2">
              <Textarea value={newNote} onChange={e => setNewNote(e.target.value)} placeholder="Add a note..." rows={2} className="flex-1" />
              <Button size="sm" className="self-end" onClick={() => notesDialogId && addNote(notesDialogId)} disabled={!newNote.trim()}>Add</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
