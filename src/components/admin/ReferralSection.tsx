import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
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
import { TIER_PRICING, TIER_LABELS, type SubscriptionTier, type PaidTier } from '@/lib/tierConfig';
import {
  Plus, Link2, Copy, Trash2, Pencil, Users, DollarSign, Percent, Gift,
  ToggleLeft, ToggleRight, MessageSquare, MapPin, Globe, Building2, Phone,
  Mail, CalendarIcon, ExternalLink, Clock, UserPlus, Key, GripVertical,
  ChevronDown, ChevronRight, ArrowRight, Lock, BarChart3
} from 'lucide-react';
import ReferrerRevenueAnalytics from './ReferrerRevenueAnalytics';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

// ── Types ──────────────────────────────────────────────────────────────────

type PipelineStage = 'lead' | 'contact' | 'negotiation' | 'active';

const STAGES: { id: PipelineStage; label: string; color: string; icon: string }[] = [
  { id: 'lead', label: 'Lead', color: 'bg-blue-500/15 text-blue-400 border-blue-500/30', icon: '🎯' },
  { id: 'contact', label: 'Contact', color: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30', icon: '📞' },
  { id: 'negotiation', label: 'Negotiation', color: 'bg-purple-500/15 text-purple-400 border-purple-500/30', icon: '🤝' },
  { id: 'active', label: 'Active', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', icon: '🚀' },
];

interface Referrer {
  id: string;
  created_by: string;
  name: string;
  email: string;
  company: string;
  phone: string;
  website: string;
  location_country: string;
  location_state: string;
  how_found_me: string;
  pipeline_stage: PipelineStage;
  notes: string;
  locked: boolean;
  created_at: string;
  updated_at: string;
}

interface ReferralCode {
  id: string;
  code: string;
  referrer_id: string | null;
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

interface ReferrerNote {
  id: string;
  referrer_id: string;
  note: string;
  created_by: string | null;
  created_at: string;
}

// ── Component ──────────────────────────────────────────────────────────────

interface ReferralSectionProps {
  viewOnly?: 'pipeline' | 'income' | 'analytics';
}

export default function ReferralSection({ viewOnly }: ReferralSectionProps = {}) {
  const { toast } = useToast();
  const [referrers, setReferrers] = useState<Referrer[]>([]);
  const [codes, setCodes] = useState<ReferralCode[]>([]);
  const [signups, setSignups] = useState<ReferralSignup[]>([]);
  const [allNotes, setAllNotes] = useState<ReferralNote[]>([]);
  const [referrerNotes, setReferrerNotes] = useState<ReferrerNote[]>([]);
  const [discoverySources, setDiscoverySources] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCard, setActiveCard] = useState<'pipeline' | 'income' | 'analytics' | null>(viewOnly || 'pipeline');
  const [profiles, setProfiles] = useState<any[]>([]);

  // Dialogs
  const [referrerDialogOpen, setReferrerDialogOpen] = useState(false);
  const [codeDialogOpen, setCodeDialogOpen] = useState(false);
  const [notesDialogId, setNotesDialogId] = useState<string | null>(null);
  const [editReferrerId, setEditReferrerId] = useState<string | null>(null);
  const [expandedReferrerId, setExpandedReferrerId] = useState<string | null>(null);
  const [newNote, setNewNote] = useState('');
  const [newSource, setNewSource] = useState('');
  const [showAddSource, setShowAddSource] = useState(false);

  // Referrer form
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formCompany, setFormCompany] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formWebsite, setFormWebsite] = useState('');
  const [formCountry, setFormCountry] = useState('');
  const [formState, setFormState] = useState('');
  const [formHowFound, setFormHowFound] = useState('');
  const [formStage, setFormStage] = useState<PipelineStage>('lead');
  const [formNotes, setFormNotes] = useState('');

  // Code form
  const [codeReferrerId, setCodeReferrerId] = useState<string | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formRewardType, setFormRewardType] = useState<'revenue_share' | 'discount'>('revenue_share');
  const [formRewardValue, setFormRewardValue] = useState('10');
  const [formDuration, setFormDuration] = useState('12');
  const [formMaxUses, setFormMaxUses] = useState('');
  const [formStartsAt, setFormStartsAt] = useState<Date | undefined>(new Date());
  const [formExpiresAt, setFormExpiresAt] = useState<Date | undefined>(undefined);

  // Drag state
  const [draggedReferrerId, setDraggedReferrerId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [{ data: referrersData }, { data: codesData }, { data: signupsData }, { data: notesData }, { data: referrerNotesData }, { data: sourcesData }, { data: profilesData }] = await Promise.all([
      supabase.from('referrers' as any).select('*').order('created_at', { ascending: false }),
      supabase.from('referral_codes').select('*').order('created_at', { ascending: false }),
      supabase.from('referral_signups').select('*').order('signed_up_at', { ascending: false }),
      supabase.from('referral_notes').select('*').order('created_at', { ascending: false }),
      supabase.from('referrer_notes' as any).select('*').order('created_at', { ascending: false }),
      supabase.from('referral_discovery_sources').select('*').order('label'),
      supabase.from('profiles').select('user_id, email, billing_cycle, subscription_tier, is_premium'),
    ]);
    if (referrersData) setReferrers(referrersData as any);
    if (codesData) setCodes(codesData as any);
    if (signupsData) setSignups(signupsData as any);
    if (notesData) setAllNotes(notesData as any);
    if (referrerNotesData) setReferrerNotes(referrerNotesData as any);
    if (sourcesData) setDiscoverySources((sourcesData as any[]).map((s: any) => s.label));
    if (profilesData) setProfiles(profilesData as any);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Referrer Income Calculations ────────────────────────────────────
  const PAID_TIERS: PaidTier[] = ['bronze', 'silver', 'gold', 'platinum'];
  const TIER_BADGE_INCOME: Record<string, string> = {
    bronze: 'bg-amber-700/15 text-amber-700',
    silver: 'bg-slate-400/15 text-slate-400',
    gold: 'bg-yellow-500/15 text-yellow-500',
    platinum: 'bg-violet-400/15 text-violet-400',
  };

  function getMonthlyRevenue(tier: SubscriptionTier, cycle: string): number {
    if (tier === 'free' || tier === 'no_charge') return 0;
    const p = TIER_PRICING[tier as PaidTier];
    if (!p) return 0;
    switch (cycle) {
      case 'yearly': return p.yearly / 12;
      case 'quarterly': return p.quarterly / 3;
      default: return p.monthly;
    }
  }

  const fmtMoney = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const incomeAnalysis = useMemo(() => {
    // We need user subscription data — fetch from signups + codes
    const codeMap = new Map(codes.map(c => [c.id, c]));
    const referrerIncome: Record<string, {
      name: string; email: string; rewardType: string; rewardValue: number;
      signups: number; tierBreakdown: Record<string, number>;
      totalRevenue: number; paymentDue: number;
    }> = {};

    for (const signup of signups) {
      const code = codeMap.get(signup.referral_code_id);
      if (!code) continue;
      const key = code.referrer_id || code.referrer_email || code.code;
      if (!referrerIncome[key]) {
        referrerIncome[key] = {
          name: code.referrer_name || code.code,
          email: code.referrer_email,
          rewardType: code.reward_type,
          rewardValue: code.reward_value,
          signups: 0, tierBreakdown: {}, totalRevenue: 0, paymentDue: 0,
        };
      }
      const r = referrerIncome[key];
      r.signups++;
      const st = signup.subscription_tier || 'free';
      r.tierBreakdown[st] = (r.tierBreakdown[st] || 0) + 1;
      r.totalRevenue += Number(signup.total_revenue_generated || 0);
    }

    for (const key of Object.keys(referrerIncome)) {
      const r = referrerIncome[key];
      if (r.rewardType === 'revenue_share' || r.rewardType === 'Revenue Share') {
        r.paymentDue = Math.round(r.totalRevenue * (r.rewardValue / 100) * 100) / 100;
      } else {
        r.paymentDue = 0;
      }
    }

    const referrerList = Object.values(referrerIncome).sort((a, b) => b.paymentDue - a.paymentDue);
    const totalReferrerPaymentDue = referrerList.reduce((s, r) => s + r.paymentDue, 0);
    return { referrerList, totalReferrerPaymentDue };
  }, [codes, signups]);

  // ── Helpers ────────────────────────────────────────────────────────────

  const generateCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'REF-';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    setFormCode(code);
  };

  const defaultSources = ['Google Search', 'Social Media', 'YouTube', 'Word of Mouth', 'Blog / Article', 'Podcast', 'Conference / Event', 'Cold Outreach', 'Existing Client', 'Partner Referral', 'Advertisement', 'Other'];
  const allSources = [...new Set([...defaultSources, ...discoverySources])].sort();

  const getCodesForReferrer = (referrerId: string) => codes.filter(c => c.referrer_id === referrerId);
  const getSignupsForCode = (codeId: string) => signups.filter(s => s.referral_code_id === codeId);
  const getNotesForCode = (codeId: string) => allNotes.filter(n => n.referral_code_id === codeId);

  const totalEarnings = signups.reduce((s, r) => s + Number(r.referrer_earnings), 0);

  // ── Referrer CRUD ──────────────────────────────────────────────────────

  const resetReferrerForm = () => {
    setFormName(''); setFormEmail(''); setFormCompany(''); setFormPhone('');
    setFormWebsite(''); setFormCountry(''); setFormState(''); setFormHowFound('');
    setFormStage('lead'); setFormNotes(''); setEditReferrerId(null);
  };

  const openAddReferrer = (stage: PipelineStage = 'lead') => {
    resetReferrerForm();
    setFormStage(stage);
    setReferrerDialogOpen(true);
  };

  const openEditReferrer = (r: Referrer) => {
    setEditReferrerId(r.id);
    setFormName(r.name); setFormEmail(r.email); setFormCompany(r.company);
    setFormPhone(r.phone); setFormWebsite(r.website); setFormCountry(r.location_country);
    setFormState(r.location_state); setFormHowFound(r.how_found_me);
    setFormStage(r.pipeline_stage); setFormNotes(r.notes);
    setReferrerDialogOpen(true);
  };

  const saveReferrer = async () => {
    if (!formName.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    const payload: any = {
      name: formName, email: formEmail, company: formCompany, phone: formPhone,
      website: formWebsite, location_country: formCountry, location_state: formState,
      how_found_me: formHowFound, pipeline_stage: formStage, notes: formNotes,
      updated_at: new Date().toISOString(),
    };
    if (editReferrerId) {
      await supabase.from('referrers' as any).update(payload).eq('id', editReferrerId);
      toast({ title: '✅ Referrer updated' });
    } else {
      payload.created_by = user?.id;
      await supabase.from('referrers' as any).insert(payload);
      toast({ title: '🎉 Referrer added', description: `${formName} added to pipeline.` });
    }
    setReferrerDialogOpen(false);
    resetReferrerForm();
    fetchData();
  };

  const deleteReferrer = async (id: string) => {
    const r = referrers.find(ref => ref.id === id);
    if (r?.locked) return;
    await supabase.from('referrers' as any).delete().eq('id', id);
    setReferrers(prev => prev.filter(r => r.id !== id));
    toast({ title: 'Deleted', description: 'Referrer removed.' });
  };

  const toggleReferrerLock = async (id: string) => {
    const r = referrers.find(ref => ref.id === id);
    if (!r) return;
    const newLocked = !r.locked;
    await supabase.from('referrers' as any).update({ locked: newLocked, updated_at: new Date().toISOString() } as any).eq('id', id);
    setReferrers(prev => prev.map(ref => ref.id === id ? { ...ref, locked: newLocked } : ref));
  };

  const moveReferrerStage = async (referrerId: string, newStage: PipelineStage) => {
    const referrer = referrers.find(r => r.id === referrerId);
    const oldStageLabel = referrer ? STAGES.find(s => s.id === referrer.pipeline_stage)?.label : '';
    const newStageLabel = STAGES.find(s => s.id === newStage)?.label;
    await supabase.from('referrers' as any).update({ pipeline_stage: newStage, updated_at: new Date().toISOString() } as any).eq('id', referrerId);
    setReferrers(prev => prev.map(r => r.id === referrerId ? { ...r, pipeline_stage: newStage } : r));
    // Auto-add timestamped note for stage change
    await addReferrerNote(referrerId, `📋 Stage changed: ${oldStageLabel} → ${newStageLabel}`);
  };

  // ── Referrer Notes ─────────────────────────────────────────────────────
  const addReferrerNote = async (referrerId: string, note: string) => {
    if (!note.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase.from('referrer_notes' as any).insert({ referrer_id: referrerId, note: note.trim(), created_by: user?.id } as any).select().single();
    if (data) setReferrerNotes(prev => [data as any, ...prev]);
  };

  const deleteReferrerNote = async (noteId: string) => {
    await supabase.from('referrer_notes' as any).delete().eq('id', noteId);
    setReferrerNotes(prev => prev.filter(n => n.id !== noteId));
  };

  const getReferrerNotes = (referrerId: string) => referrerNotes.filter(n => n.referrer_id === referrerId);

  // ── Code CRUD ──────────────────────────────────────────────────────────

  const resetCodeForm = () => {
    setFormCode(''); setFormRewardType('revenue_share'); setFormRewardValue('10');
    setFormDuration('12'); setFormMaxUses(''); setFormStartsAt(new Date());
    setFormExpiresAt(undefined); setCodeReferrerId(null);
  };

  const openGenerateCode = (referrer: Referrer) => {
    resetCodeForm();
    setCodeReferrerId(referrer.id);
    generateCode();
    setCodeDialogOpen(true);
  };

  const saveCode = async () => {
    if (!formCode || !codeReferrerId) return;
    const { data: { user } } = await supabase.auth.getUser();
    const referrer = referrers.find(r => r.id === codeReferrerId);
    if (!referrer) return;
    const payload: any = {
      code: formCode.toUpperCase(),
      referrer_id: codeReferrerId,
      created_by: user?.id,
      referrer_name: referrer.name,
      referrer_email: referrer.email,
      company: referrer.company,
      phone: referrer.phone,
      website: referrer.website,
      location_country: referrer.location_country,
      location_state: referrer.location_state,
      how_found_me: referrer.how_found_me,
      reward_type: formRewardType,
      reward_value: parseFloat(formRewardValue) || 10,
      discount_duration_months: parseInt(formDuration) || 12,
      max_uses: formMaxUses ? parseInt(formMaxUses) : null,
      starts_at: formStartsAt ? formStartsAt.toISOString() : new Date().toISOString(),
      expires_at: formExpiresAt ? formExpiresAt.toISOString() : null,
      notes: '',
    };
    await supabase.from('referral_codes').insert(payload);
    toast({ title: '🔑 Code generated', description: `${formCode} created for ${referrer.name}.` });

    // Auto-move to active if generating first code and currently in negotiation
    if (referrer.pipeline_stage === 'negotiation') {
      await moveReferrerStage(referrer.id, 'active');
    }

    setCodeDialogOpen(false);
    resetCodeForm();
    fetchData();
  };

  const toggleCodeActive = async (c: ReferralCode) => {
    await supabase.from('referral_codes').update({ is_active: !c.is_active } as any).eq('id', c.id);
    setCodes(prev => prev.map(x => x.id === c.id ? { ...x, is_active: !x.is_active } : x));
  };

  const deleteCode = async (id: string) => {
    await supabase.from('referral_codes').delete().eq('id', id);
    setCodes(prev => prev.filter(c => c.id !== id));
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({ title: '📋 Copied!', description: `${code} copied to clipboard.` });
  };

  // ── Notes ──────────────────────────────────────────────────────────────

  const addNote = async (codeId: string) => {
    if (!newNote.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('referral_notes').insert({ referral_code_id: codeId, note: newNote.trim(), created_by: user?.id } as any);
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
    await supabase.from('referral_discovery_sources').insert({ label: newSource.trim(), created_by: user?.id } as any);
    setDiscoverySources(prev => [...prev, newSource.trim()].sort());
    setFormHowFound(newSource.trim());
    setNewSource('');
    setShowAddSource(false);
  };

  // ── Drag & Drop ────────────────────────────────────────────────────────

  const handleDragStart = (e: React.DragEvent, referrerId: string) => {
    setDraggedReferrerId(referrerId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetStage: PipelineStage) => {
    e.preventDefault();
    if (draggedReferrerId) {
      moveReferrerStage(draggedReferrerId, targetStage);
      setDraggedReferrerId(null);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────

  const getReferrersByStage = (stage: PipelineStage) => referrers.filter(r => r.pipeline_stage === stage);

  return (
    <div className="space-y-4">
      {/* ─── Card Selectors ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          onClick={() => setActiveCard(activeCard === 'pipeline' ? null : 'pipeline')}
          className={cn(
            "p-4 rounded-xl border text-left transition-all",
            activeCard === 'pipeline'
              ? "bg-primary/10 border-primary/40 shadow-md"
              : "bg-card border-border hover:border-primary/30 hover:shadow-sm"
          )}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-primary" />
              <span className="text-sm font-bold text-foreground">Referral Pipeline</span>
            </div>
            {activeCard === 'pipeline' ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          </div>
          <p className="text-xs text-muted-foreground mt-1">{referrers.length} referrers · {codes.filter(c => c.is_active && c.referrer_id).length} active codes · {signups.length} signups</p>
        </button>

        <button
          onClick={() => setActiveCard(activeCard === 'analytics' ? null : 'analytics')}
          className={cn(
            "p-4 rounded-xl border text-left transition-all",
            activeCard === 'analytics'
              ? "bg-primary/10 border-primary/40 shadow-md"
              : "bg-card border-border hover:border-primary/30 hover:shadow-sm"
          )}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-profit" />
              <span className="text-sm font-bold text-foreground">Revenue Analytics</span>
            </div>
            {activeCard === 'analytics' ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Per-referrer income, tier breakdown & reports</p>
        </button>

        <button
          onClick={() => setActiveCard(activeCard === 'income' ? null : 'income')}
          className={cn(
            "p-4 rounded-xl border text-left transition-all",
            activeCard === 'income'
              ? "bg-primary/10 border-primary/40 shadow-md"
              : "bg-card border-border hover:border-primary/30 hover:shadow-sm"
          )}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-amber-400" />
              <span className="text-sm font-bold text-foreground">Referrer Income & Payments</span>
            </div>
            {activeCard === 'income' ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {incomeAnalysis.referrerList.length} referrers · {fmtMoney(incomeAnalysis.totalReferrerPaymentDue)}/mo due
          </p>
        </button>
      </div>

      {/* ─── Referral Pipeline Card ─── */}
      {activeCard === 'pipeline' && (
        <Card className="bg-card border border-border shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Link2 className="h-5 w-5 text-primary" /> Referral Pipeline
              </CardTitle>
              <Button size="sm" className="gap-1.5" onClick={() => openAddReferrer()}>
                <UserPlus className="h-3.5 w-3.5" /> Referrer
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Summary Stats */}
            <div className="grid grid-cols-4 gap-3">
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Pipeline</p>
                <p className="text-xl font-bold font-mono text-foreground">{referrers.length}</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Active Codes</p>
                <p className="text-xl font-bold font-mono text-primary">{codes.filter(c => c.is_active && c.referrer_id).length}</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total Referred</p>
                <p className="text-xl font-bold font-mono text-profit">{signups.length}</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Earnings</p>
                <p className="text-xl font-bold font-mono text-warning">${totalEarnings.toFixed(2)}</p>
              </div>
            </div>

            {/* Kanban Board */}
            {loading ? (
              <p className="text-sm text-muted-foreground text-center py-4">Loading...</p>
            ) : (
              <div className="grid grid-cols-4 gap-3 min-h-[300px]">
                {STAGES.map(stage => {
                  const stageReferrers = getReferrersByStage(stage.id);
                  return (
                    <div
                      key={stage.id}
                      className="flex flex-col rounded-lg border border-border/50 bg-muted/20 overflow-hidden"
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, stage.id)}
                    >
                      <div className={cn("px-3 py-2 border-b border-border/30 flex items-center justify-between", stage.color.split(' ')[0])}>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm">{stage.icon}</span>
                          <span className={cn("text-xs font-bold uppercase tracking-wider", stage.color.split(' ')[1])}>{stage.label}</span>
                          <Badge variant="secondary" className="text-[9px] h-4 px-1 ml-1">{stageReferrers.length}</Badge>
                        </div>
                        <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => openAddReferrer(stage.id)}>
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                      <div className="flex-1 p-2 space-y-2 overflow-y-auto max-h-[500px]">
                        {stageReferrers.length === 0 && (
                          <p className="text-[10px] text-muted-foreground text-center py-4 italic">Drop referrers here</p>
                        )}
                        {stageReferrers.map(r => (
                          <ReferrerCard
                            key={r.id}
                            referrer={r}
                            codes={getCodesForReferrer(r.id)}
                            signups={signups}
                            allNotes={allNotes}
                            referrerNotes={getReferrerNotes(r.id)}
                            isExpanded={expandedReferrerId === r.id}
                            onToggleExpand={() => setExpandedReferrerId(expandedReferrerId === r.id ? null : r.id)}
                            onEdit={() => openEditReferrer(r)}
                            onDelete={() => deleteReferrer(r.id)}
                            onGenerateCode={() => openGenerateCode(r)}
                            onToggleCodeActive={toggleCodeActive}
                            onDeleteCode={deleteCode}
                            onCopyCode={copyCode}
                            onOpenNotes={(codeId) => { setNotesDialogId(codeId); setNewNote(''); }}
                            onDragStart={(e) => handleDragStart(e, r.id)}
                            onMoveStage={(newStage) => moveReferrerStage(r.id, newStage)}
                            onToggleLock={() => toggleReferrerLock(r.id)}
                            onAddReferrerNote={(note) => addReferrerNote(r.id, note)}
                            onDeleteReferrerNote={deleteReferrerNote}
                            stages={STAGES}
                            currentStage={stage}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>

          {/* Add / Edit Referrer Dialog */}
          <Dialog open={referrerDialogOpen} onOpenChange={(v) => { if (!v) resetReferrerForm(); setReferrerDialogOpen(v); }}>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editReferrerId ? 'Edit' : 'Add'} Referrer</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Name *</Label>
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
                <div className="space-y-2">
                  <Label>How Did They Find Me?</Label>
                  {!showAddSource ? (
                    <div className="flex gap-2">
                      <Select value={formHowFound} onValueChange={setFormHowFound}>
                        <SelectTrigger><SelectValue placeholder="Select source..." /></SelectTrigger>
                        <SelectContent>
                          {allSources.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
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
                <div className="space-y-2">
                  <Label>Pipeline Stage</Label>
                  <Select value={formStage} onValueChange={(v) => setFormStage(v as PipelineStage)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STAGES.map(s => <SelectItem key={s.id} value={s.id}>{s.icon} {s.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Notes</Label>
                  <Textarea value={formNotes} onChange={e => setFormNotes(e.target.value)} placeholder="Notes about this referrer, conversations, follow-ups..." rows={3} />
                </div>
                <Button className="w-full" onClick={saveReferrer} disabled={!formName.trim()}>
                  {editReferrerId ? 'Update Referrer' : 'Add to Pipeline'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Generate Code Dialog */}
          <Dialog open={codeDialogOpen} onOpenChange={(v) => { if (!v) resetCodeForm(); setCodeDialogOpen(v); }}>
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Key className="h-4 w-4 text-primary" />
                  Generate Referral Code
                  {codeReferrerId && (
                    <span className="text-sm font-normal text-muted-foreground">
                      for {referrers.find(r => r.id === codeReferrerId)?.name}
                    </span>
                  )}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Referral Code</Label>
                  <div className="flex gap-2">
                    <Input value={formCode} onChange={e => setFormCode(e.target.value.toUpperCase())} placeholder="REF-XXXXXX" className="font-mono" />
                    <Button variant="outline" size="sm" onClick={generateCode} type="button">Generate</Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Reward Type</Label>
                  <Select value={formRewardType} onValueChange={(v) => setFormRewardType(v as any)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="revenue_share">💰 Revenue Share</SelectItem>
                      <SelectItem value="discount">🎁 Discount</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>{formRewardType === 'revenue_share' ? 'Revenue %' : 'Discount %'}</Label>
                    <Input type="number" min="1" max="100" value={formRewardValue} onChange={e => setFormRewardValue(e.target.value)} />
                  </div>
                  {formRewardType === 'discount' && (
                    <div className="space-y-2">
                      <Label>Duration (months)</Label>
                      <Input type="number" min="1" max="36" value={formDuration} onChange={e => setFormDuration(e.target.value)} />
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Max Uses (optional)</Label>
                  <Input type="number" min="1" value={formMaxUses} onChange={e => setFormMaxUses(e.target.value)} placeholder="Unlimited" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Start Date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className={cn("w-full justify-start text-left font-normal text-xs", !formStartsAt && "text-muted-foreground")}>
                          <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                          {formStartsAt ? format(formStartsAt, 'PP') : 'Pick date'}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={formStartsAt} onSelect={setFormStartsAt} initialFocus className="p-3 pointer-events-auto" />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="space-y-2">
                    <Label>End Date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className={cn("w-full justify-start text-left font-normal text-xs", !formExpiresAt && "text-muted-foreground")}>
                          <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                          {formExpiresAt ? format(formExpiresAt, 'PP') : 'No end'}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={formExpiresAt} onSelect={setFormExpiresAt} initialFocus className="p-3 pointer-events-auto" />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
                <Button className="w-full" onClick={saveCode} disabled={!formCode}>
                  Generate Code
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
                <div className="flex gap-2">
                  <Textarea value={newNote} onChange={e => setNewNote(e.target.value)} placeholder="Add a note..." rows={2} className="flex-1" />
                  <Button size="sm" className="self-end" onClick={() => notesDialogId && addNote(notesDialogId)} disabled={!newNote.trim()}>Add</Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </Card>
      )}

      {/* ─── Revenue Analytics Card ─── */}
      {activeCard === 'analytics' && (
        <Card className="bg-card border border-border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-profit" /> Referrer Revenue Analytics
            </CardTitle>
            <p className="text-[11px] text-muted-foreground">
              Detailed revenue analytics per referrer with tier breakdowns, billing cycles, and printable transparency reports.
            </p>
          </CardHeader>
          <CardContent>
            <ReferrerRevenueAnalytics codes={codes as any} signups={signups as any} profiles={profiles} />
          </CardContent>
        </Card>
      )}

      {activeCard === 'income' && (
        <Card className="bg-card border border-border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" /> Referrer Income & Payments Due
            </CardTitle>
            <p className="text-[11px] text-muted-foreground">
              Referrer payments are calculated 1 month in arrears based on agreed % of monthly revenue from referred subscribers.
            </p>
          </CardHeader>
          <CardContent>
            {incomeAnalysis.referrerList.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No referral signups yet</p>
            ) : (
              <>
                <div className="space-y-2 max-h-[350px] overflow-y-auto">
                  {incomeAnalysis.referrerList.map((r, i) => (
                    <div key={i} className="p-3 rounded-lg border border-border hover:border-primary/30 transition-colors">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <p className="text-sm font-medium text-foreground">{r.name}</p>
                          <p className="text-[11px] text-muted-foreground">{r.email} · {r.signups} signup{r.signups !== 1 ? 's' : ''}</p>
                        </div>
                        <div className="text-right">
                          <span className={cn(
                            "text-[10px] font-bold uppercase px-2 py-0.5 rounded-full",
                            r.rewardType === 'Revenue Share' || r.rewardType === 'revenue_share'
                              ? "bg-primary/15 text-primary"
                              : "bg-muted text-muted-foreground"
                          )}>
                            {r.rewardType === 'Revenue Share' || r.rewardType === 'revenue_share'
                              ? `${r.rewardValue}% Revenue Share`
                              : `${r.rewardValue}% Discount`}
                          </span>
                        </div>
                      </div>
                      {/* Tier breakdown */}
                      <div className="flex items-center gap-2 mb-2">
                        {Object.entries(r.tierBreakdown).filter(([t]) => t !== 'free').map(([t, count]) => (
                          <span key={t} className={cn("text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full", TIER_BADGE_INCOME[t] || "bg-muted text-muted-foreground")}>
                            {TIER_LABELS[t as SubscriptionTier] || t}: {count}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-border/30">
                        <div className="text-xs text-muted-foreground">
                          Monthly revenue from referrals: <span className="font-mono text-foreground">{fmtMoney(r.totalRevenue)}</span>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-muted-foreground">Payment Due (in arrears)</p>
                          <p className={cn("font-mono text-sm font-bold", r.paymentDue > 0 ? "text-amber-400" : "text-muted-foreground")}>
                            {fmtMoney(r.paymentDue)}/mo
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                  <span className="text-sm font-semibold text-foreground">Total Referrer Payments Due</span>
                  <span className="font-mono text-sm font-bold text-amber-400">{fmtMoney(incomeAnalysis.totalReferrerPaymentDue)}/mo</span>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Referrer Card Sub-Component ────────────────────────────────────────────

interface ReferrerCardProps {
  referrer: Referrer;
  codes: ReferralCode[];
  signups: ReferralSignup[];
  allNotes: ReferralNote[];
  referrerNotes: ReferrerNote[];
  isExpanded: boolean;
  onToggleExpand: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onGenerateCode: () => void;
  onToggleCodeActive: (c: ReferralCode) => void;
  onDeleteCode: (id: string) => void;
  onCopyCode: (code: string) => void;
  onOpenNotes: (codeId: string) => void;
  onDragStart: (e: React.DragEvent) => void;
  onMoveStage: (stage: PipelineStage) => void;
  onToggleLock: () => void;
  onAddReferrerNote: (note: string) => void;
  onDeleteReferrerNote: (noteId: string) => void;
  stages: typeof STAGES;
  currentStage: typeof STAGES[0];
}

function ReferrerCard({
  referrer: r, codes, signups, allNotes, referrerNotes, isExpanded, onToggleExpand,
  onEdit, onDelete, onGenerateCode, onToggleCodeActive, onDeleteCode,
  onCopyCode, onOpenNotes, onDragStart, onMoveStage, onToggleLock,
  onAddReferrerNote, onDeleteReferrerNote, stages, currentStage
}: ReferrerCardProps) {
  const [noteInput, setNoteInput] = useState('');

  const totalEarnings = codes.reduce((sum, c) => {
    return sum + signups.filter(s => s.referral_code_id === c.id).reduce((s, r) => s + Number(r.referrer_earnings), 0);
  }, 0);
  const totalSignups = codes.reduce((sum, c) => sum + signups.filter(s => s.referral_code_id === c.id).length, 0);
  const currentIdx = stages.findIndex(s => s.id === currentStage.id);
  const nextStage = currentIdx < stages.length - 1 ? stages[currentIdx + 1] : null;

  return (
    <div
      draggable
      onDragStart={onDragStart}
      className="rounded-lg border border-border/40 bg-card shadow-sm hover:shadow-md transition-all cursor-grab active:cursor-grabbing"
    >
      {/* Header */}
      <div className="p-2.5 pb-1.5">
        <div className="flex items-start justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0 flex-1" onClick={onToggleExpand}>
            <GripVertical className="h-3 w-3 text-muted-foreground/50 shrink-0" />
            <div className="min-w-0 cursor-pointer">
              <p className="text-xs font-semibold text-foreground truncate">{r.name}</p>
              {r.company && <p className="text-[10px] text-muted-foreground truncate">{r.company}</p>}
            </div>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className={cn("h-5 w-5", r.locked ? "text-primary" : "text-muted-foreground")}
              onClick={onToggleLock}
              title={r.locked ? "Unlock" : "Lock"}
            >
              <Lock className="h-2.5 w-2.5" />
            </Button>
            {!r.locked && (
              <Button variant="ghost" size="icon" className="h-5 w-5" onClick={onEdit}>
                <Pencil className="h-2.5 w-2.5" />
              </Button>
            )}
            {!r.locked && (
              <Button variant="ghost" size="icon" className="h-5 w-5 text-muted-foreground hover:text-destructive" onClick={onDelete}>
                <Trash2 className="h-2.5 w-2.5" />
              </Button>
            )}
          </div>
        </div>

        {/* Contact details - compact */}
        <div className="mt-1.5 space-y-0.5">
          {r.email && (
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Mail className="h-2.5 w-2.5 shrink-0 text-primary/50" />
              <span className="truncate">{r.email}</span>
            </div>
          )}
          {r.phone && (
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Phone className="h-2.5 w-2.5 shrink-0 text-primary/50" />
              <span>{r.phone}</span>
            </div>
          )}
          {(r.location_country || r.location_state) && (
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <MapPin className="h-2.5 w-2.5 shrink-0 text-primary/50" />
              <span>{[r.location_state, r.location_country].filter(Boolean).join(', ')}</span>
            </div>
          )}
          {r.how_found_me && (
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Globe className="h-2.5 w-2.5 shrink-0 text-primary/50" />
              <span>{r.how_found_me}</span>
            </div>
          )}
        </div>

        {/* Codes & stats row */}
        <div className="mt-2 flex items-center gap-2 flex-wrap">
          {codes.length > 0 && (
            <Badge variant="outline" className="text-[9px] h-4 px-1 gap-0.5">
              <Key className="h-2 w-2" /> {codes.length} code{codes.length > 1 ? 's' : ''}
            </Badge>
          )}
          {totalSignups > 0 && (
            <Badge variant="outline" className="text-[9px] h-4 px-1 gap-0.5 text-profit border-profit/30">
              <Users className="h-2 w-2" /> {totalSignups}
            </Badge>
          )}
          {totalEarnings > 0 && (
            <Badge variant="outline" className="text-[9px] h-4 px-1 gap-0.5 text-warning border-warning/30">
              <DollarSign className="h-2 w-2" /> ${totalEarnings.toFixed(0)}
            </Badge>
          )}
        </div>

        {/* Notes preview */}
        {r.notes && (
          <p className="text-[9px] text-muted-foreground mt-1.5 line-clamp-2 italic bg-muted/30 rounded px-1.5 py-0.5">📝 {r.notes}</p>
        )}
      </div>

      {/* Action buttons */}
      <div className="px-2.5 pb-2 pt-1 flex items-center gap-1">
        <Button variant="outline" size="sm" className="h-6 text-[10px] gap-1 flex-1" onClick={onGenerateCode}>
          <Key className="h-2.5 w-2.5" /> Generate Code
        </Button>
        {nextStage && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-[10px] gap-0.5 px-2"
            onClick={() => onMoveStage(nextStage.id)}
            title={`Move to ${nextStage.label}`}
          >
            <ArrowRight className="h-2.5 w-2.5" />
            {nextStage.icon}
          </Button>
        )}
      </div>

      {/* Expanded: Codes List */}
      {isExpanded && codes.length > 0 && (
        <div className="border-t border-border/30 px-2.5 py-2 space-y-1.5">
          <p className="text-[9px] text-muted-foreground uppercase tracking-wider font-bold">Codes</p>
          {codes.map(c => {
            const codeSignups = signups.filter(s => s.referral_code_id === c.id);
            const codeNotes = allNotes.filter(n => n.referral_code_id === c.id);
            return (
              <div key={c.id} className={cn("rounded border p-1.5 text-[10px]", c.is_active ? "border-border/40 bg-muted/20" : "border-border/20 opacity-50")}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <code className="font-mono font-bold text-primary bg-primary/10 px-1 rounded text-[10px]">{c.code}</code>
                    <Button variant="ghost" size="icon" className="h-4 w-4" onClick={() => onCopyCode(c.code)}><Copy className="h-2 w-2" /></Button>
                    {c.is_active ? (
                      <Badge className="bg-profit/15 text-profit text-[8px] h-3.5 px-1">Active</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[8px] h-3.5 px-1">Off</Badge>
                    )}
                    <span className="text-muted-foreground">{c.reward_type === 'revenue_share' ? `${c.reward_value}% Rev` : `${c.reward_value}% Disc`}</span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <Button variant="ghost" size="icon" className="h-4 w-4 relative" onClick={() => onOpenNotes(c.id)}>
                      <MessageSquare className="h-2.5 w-2.5" />
                      {codeNotes.length > 0 && <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-primary text-[7px] text-primary-foreground flex items-center justify-center">{codeNotes.length}</span>}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-4 w-4" onClick={() => onToggleCodeActive(c)}>
                      {c.is_active ? <ToggleRight className="h-3 w-3 text-profit" /> : <ToggleLeft className="h-3 w-3" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-4 w-4 text-muted-foreground hover:text-destructive" onClick={() => onDeleteCode(c.id)}>
                      <Trash2 className="h-2.5 w-2.5" />
                    </Button>
                  </div>
                </div>
                {c.starts_at && (
                  <div className="flex items-center gap-1 text-[9px] text-muted-foreground mt-0.5">
                    <CalendarIcon className="h-2 w-2" />
                    {format(new Date(c.starts_at), 'MMM d, yyyy')}
                    {c.expires_at ? ` → ${format(new Date(c.expires_at), 'MMM d, yyyy')}` : ''}
                  </div>
                )}
                {codeSignups.length > 0 && (
                  <div className="flex items-center gap-1 text-[9px] text-muted-foreground mt-0.5">
                    <Users className="h-2 w-2" /> {codeSignups.length} signups · ${codeSignups.reduce((s, r) => s + Number(r.referrer_earnings), 0).toFixed(2)} earned
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Expanded: Referrer Notes with timestamps */}
      {isExpanded && (
        <div className="border-t border-border/30 px-2.5 py-2 space-y-1.5">
          <p className="text-[9px] text-muted-foreground uppercase tracking-wider font-bold flex items-center gap-1">
            <MessageSquare className="h-2.5 w-2.5" /> Activity Notes
            {referrerNotes.length > 0 && <Badge variant="secondary" className="text-[8px] h-3.5 px-1">{referrerNotes.length}</Badge>}
          </p>
          {/* Add note input */}
          <div className="flex gap-1.5">
            <Input
              value={noteInput}
              onChange={e => setNoteInput(e.target.value)}
              placeholder="Add a note..."
              className="h-6 text-[10px]"
              onKeyDown={e => {
                if (e.key === 'Enter' && noteInput.trim()) {
                  onAddReferrerNote(noteInput);
                  setNoteInput('');
                }
              }}
            />
            <Button
              size="sm"
              className="h-6 text-[9px] px-2"
              disabled={!noteInput.trim()}
              onClick={() => { onAddReferrerNote(noteInput); setNoteInput(''); }}
            >
              Add
            </Button>
          </div>
          {/* Notes list */}
          {referrerNotes.length > 0 && (
            <div className="space-y-1 max-h-[150px] overflow-y-auto">
              {referrerNotes.map(n => (
                <div key={n.id} className="rounded bg-muted/30 px-2 py-1.5 group/note">
                  <p className="text-[10px] text-foreground">{n.note}</p>
                  <div className="flex items-center justify-between mt-0.5">
                    <p className="text-[8px] text-muted-foreground flex items-center gap-0.5">
                      <Clock className="h-2 w-2" />
                      {format(new Date(n.created_at), 'MMM d, yyyy')} · {format(new Date(n.created_at), 'h:mm a')}
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-4 w-4 opacity-0 group-hover/note:opacity-100 text-muted-foreground hover:text-destructive"
                      onClick={() => onDeleteReferrerNote(n.id)}
                    >
                      <Trash2 className="h-2 w-2" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Updated timestamp */}
      <div className="px-2.5 pb-1.5">
        <p className="text-[8px] text-muted-foreground/60">
          {format(new Date(r.updated_at || r.created_at), 'MMM d, yyyy')}
        </p>
      </div>
    </div>
  );
}
