import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Copy, Trash2, ChevronDown, ChevronUp, Link2, BarChart3, Loader2, Pencil, X, Megaphone, DollarSign, Lock, Unlock, Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { format } from "date-fns";

interface LiveCampaignStats {
  page_views: number;
  cta_clicks: number;
  form_opens: number;
  signups: number;
  total_events: number;
  trial_signups: number;
}

interface MarketingContact {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  company: string;
  website: string;
  location_country: string;
  location_state: string;
  notes: string;
  utm_campaign: string;
  utm_source: string;
  utm_medium: string;
  utm_content: string;
  utm_term: string;
  campaign_start_date: string | null;
  campaign_end_date: string | null;
  status: string;
  base_url: string;
  locked: boolean;
  created_at: string;
}

interface ContactCampaign {
  id: string;
  contact_id: string;
  campaign_name: string;
  utm_campaign: string;
  utm_source: string;
  utm_medium: string;
  utm_content: string;
  utm_term: string;
  base_url: string;
  cost: number;
  cost_currency: string;
  date_paid: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  notes: string;
  created_at: string;
}

interface ContactResult {
  id: string;
  contact_id: string;
  result_date: string;
  clicks: number;
  signups: number;
  subscriptions: number;
  revenue: number;
  notes: string;
  created_at: string;
}

interface AdminCampaign {
  id: string;
  name: string;
  status: string;
}

const EMPTY_CONTACT = {
  full_name: "", email: "", phone: "", company: "", website: "",
  location_country: "", location_state: "", notes: "",
  utm_campaign: "", utm_source: "", utm_medium: "", utm_content: "", utm_term: "",
  campaign_start_date: "", campaign_end_date: "", status: "active", base_url: "",
};

const EMPTY_CAMPAIGN = {
  campaign_name: "", utm_campaign: "", utm_source: "", utm_medium: "",
  utm_content: "", utm_term: "", base_url: "", cost: 0, cost_currency: "USD",
  date_paid: "", start_date: "", end_date: "", status: "active", notes: "",
};

const EMPTY_RESULT = {
  result_date: format(new Date(), "yyyy-MM-dd"),
  clicks: 0, signups: 0, subscriptions: 0, revenue: 0, notes: "",
};

const CURRENCIES = [
  { value: "USD", symbol: "$" }, { value: "AUD", symbol: "A$" }, { value: "EUR", symbol: "€" },
  { value: "GBP", symbol: "£" }, { value: "CAD", symbol: "C$" }, { value: "JPY", symbol: "¥" },
  { value: "CHF", symbol: "Fr" }, { value: "NZD", symbol: "NZ$" }, { value: "SGD", symbol: "S$" },
  { value: "INR", symbol: "₹" }, { value: "BRL", symbol: "R$" }, { value: "ZAR", symbol: "R" },
];

const MarketingContacts = () => {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<MarketingContact[]>([]);
  const [campaigns, setCampaigns] = useState<Record<string, ContactCampaign[]>>({});
  const [results, setResults] = useState<Record<string, ContactResult[]>>({});
  const [adminCampaigns, setAdminCampaigns] = useState<AdminCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_CONTACT);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [resultForm, setResultForm] = useState(EMPTY_RESULT);
  const [showResultForm, setShowResultForm] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Campaign form state
  const [showCampaignForm, setShowCampaignForm] = useState<string | null>(null);
  const [campaignForm, setCampaignForm] = useState(EMPTY_CAMPAIGN);
  const [selectedAdminCampaign, setSelectedAdminCampaign] = useState<string>("");
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);

  // Live analytics state
  const [liveStats, setLiveStats] = useState<Record<string, LiveCampaignStats>>({});
  const [loadingStats, setLoadingStats] = useState<Record<string, boolean>>({});

  const fetchLiveStats = async (camp: ContactCampaign) => {
    if (!camp.utm_source && !camp.utm_campaign) return;
    setLoadingStats(prev => ({ ...prev, [camp.id]: true }));
    try {
      let query = supabase.from("funnel_events").select("event_type") as any;
      if (camp.utm_source) query = query.eq("utm_source", camp.utm_source);
      if (camp.utm_campaign) query = query.eq("utm_campaign", camp.utm_campaign);
      const { data: events } = await query;

      let trialQuery = supabase.from("trial_signups").select("id") as any;
      if (camp.utm_source) trialQuery = trialQuery.eq("utm_source", camp.utm_source);
      if (camp.utm_campaign) trialQuery = trialQuery.eq("utm_campaign", camp.utm_campaign);
      const { data: trials } = await trialQuery;

      const evts = (events as any[]) || [];
      setLiveStats(prev => ({
        ...prev,
        [camp.id]: {
          page_views: evts.filter(e => e.event_type === "page_view").length,
          cta_clicks: evts.filter(e => e.event_type === "hero_cta_click").length,
          form_opens: evts.filter(e => e.event_type === "trial_form_open").length,
          signups: evts.filter(e => e.event_type === "trial_signup_complete").length,
          total_events: evts.length,
          trial_signups: (trials as any[] || []).length,
        }
      }));
    } catch (err) {
      console.error("Failed to fetch live stats:", err);
    }
    setLoadingStats(prev => ({ ...prev, [camp.id]: false }));
  };

  useEffect(() => { fetchContacts(); fetchAdminCampaigns(); fetchAllCampaignCounts(); }, []);

  const fetchContacts = async () => {
    setLoading(true);
    const { data } = await supabase.from("marketing_contacts" as any).select("*").order("created_at", { ascending: false });
    const existing = (data as any[]) || [];
    setContacts(existing);

    // Auto-sync CRM contacts with "Marketer" category
    if (user) {
      const { data: crmContacts } = await supabase.from("admin_contacts" as any).select("*");
      const marketers = ((crmContacts as any[]) || []).filter((c: any) =>
        Array.isArray(c.categories) && c.categories.some((cat: string) => cat.toLowerCase().includes("market"))
      );
      const existingNames = new Set(existing.map((e: any) => `${e.full_name}||${e.company}`.toLowerCase()));
      const toSync = marketers.filter((m: any) => {
        const fullName = `${m.first_name || ""} ${m.last_name || ""}`.trim() || m.business_name || "";
        const key = `${fullName}||${m.business_name || ""}`.toLowerCase();
        return !existingNames.has(key);
      });

      if (toSync.length > 0) {
        for (const m of toSync) {
          const fullName = `${m.first_name || ""} ${m.last_name || ""}`.trim() || m.business_name || "";
          await supabase.from("marketing_contacts" as any).insert({
            full_name: fullName,
            email: m.email || "",
            phone: m.phone || "",
            company: m.business_name || "",
            website: m.website || "",
            notes: `Auto-synced from CRM contact (${m.id})`,
            created_by: user.id,
          } as any);
        }
        toast.success(`Synced ${toSync.length} contact(s) from CRM`);
        const { data: refreshed } = await supabase.from("marketing_contacts" as any).select("*").order("created_at", { ascending: false });
        setContacts((refreshed as any[]) || []);
      }
    }

    setLoading(false);
  };

  const fetchAdminCampaigns = async () => {
    const { data } = await supabase.from("admin_campaigns").select("id, name, status").order("name");
    setAdminCampaigns((data as AdminCampaign[]) || []);
  };

  const fetchCampaigns = async (contactId: string) => {
    const { data } = await supabase.from("marketing_contact_campaigns" as any).select("*").eq("contact_id", contactId).order("created_at", { ascending: false });
    setCampaigns(prev => ({ ...prev, [contactId]: (data as any[]) || [] }));
  };

  const fetchResults = async (contactId: string) => {
    const { data } = await supabase.from("marketing_contact_results" as any).select("*").eq("contact_id", contactId).order("result_date", { ascending: false });
    setResults(prev => ({ ...prev, [contactId]: (data as any[]) || [] }));
  };

  const fetchAllCampaignCounts = async () => {
    const { data } = await supabase.from("marketing_contact_campaigns" as any).select("*").order("created_at", { ascending: false });
    if (data) {
      const grouped: Record<string, ContactCampaign[]> = {};
      (data as any[]).forEach((c: any) => {
        if (!grouped[c.contact_id]) grouped[c.contact_id] = [];
        grouped[c.contact_id].push(c);
      });
      setCampaigns(grouped);
    }
  };

  const toggleExpand = (id: string) => {
    if (expandedId === id) { setExpandedId(null); return; }
    setExpandedId(id);
    if (!campaigns[id]) fetchCampaigns(id);
    if (!results[id]) fetchResults(id);
  };

  const generateUtmLink = (c: { base_url: string; utm_campaign: string; utm_source: string; utm_medium: string; utm_content: string; utm_term: string }) => {
    const base = c.base_url || "https://mytradingmate.com/sales";
    const params = new URLSearchParams();
    if (c.utm_campaign) params.set("utm_campaign", c.utm_campaign);
    if (c.utm_source) params.set("utm_source", c.utm_source);
    if (c.utm_medium) params.set("utm_medium", c.utm_medium);
    if (c.utm_content) params.set("utm_content", c.utm_content);
    if (c.utm_term) params.set("utm_term", c.utm_term);
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  };

  const copyLink = (c: any) => {
    navigator.clipboard.writeText(generateUtmLink(c));
    toast.success("UTM link copied!");
  };

  const handleSave = async () => {
    if (!form.full_name.trim()) { toast.error("Name is required"); return; }
    setSaving(true);
    if (editingId) {
      await supabase.from("marketing_contacts" as any).update({
        ...form, campaign_start_date: form.campaign_start_date || null, campaign_end_date: form.campaign_end_date || null,
      } as any).eq("id", editingId);
      toast.success("Contact updated");
    } else {
      await supabase.from("marketing_contacts" as any).insert({
        ...form, campaign_start_date: form.campaign_start_date || null, campaign_end_date: form.campaign_end_date || null, created_by: user?.id,
      } as any);
      toast.success("Contact created");
    }
    setSaving(false); setShowForm(false); setEditingId(null); setForm(EMPTY_CONTACT);
    fetchContacts();
  };

  const handleEdit = (c: MarketingContact) => {
    if (c.locked) { toast.error("Contact is locked. Unlock to edit."); return; }
    setForm({
      full_name: c.full_name, email: c.email, phone: c.phone, company: c.company, website: c.website,
      location_country: c.location_country, location_state: c.location_state, notes: c.notes,
      utm_campaign: c.utm_campaign, utm_source: c.utm_source, utm_medium: c.utm_medium,
      utm_content: c.utm_content, utm_term: c.utm_term,
      campaign_start_date: c.campaign_start_date || "", campaign_end_date: c.campaign_end_date || "",
      status: c.status, base_url: c.base_url,
    });
    setEditingId(c.id); setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    const contact = contacts.find(c => c.id === id);
    if (contact?.locked) { toast.error("Contact is locked. Unlock to delete."); return; }
    if (!confirm("Delete this marketing contact and all campaigns?")) return;
    await supabase.from("marketing_contacts" as any).delete().eq("id", id);
    toast.success("Deleted"); fetchContacts();
  };

  const toggleLock = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const contact = contacts.find(c => c.id === id);
    if (!contact) return;
    const newLocked = !contact.locked;
    await supabase.from("marketing_contacts" as any).update({ locked: newLocked } as any).eq("id", id);
    setContacts(prev => prev.map(c => c.id === id ? { ...c, locked: newLocked } : c));
    toast.success(newLocked ? "Contact locked" : "Contact unlocked");
  };

  // --- Campaign handlers ---
  const handleSelectAdminCampaign = (campaignId: string) => {
    setSelectedAdminCampaign(campaignId);
    const ac = adminCampaigns.find(c => c.id === campaignId);
    if (ac) {
      const utmCampaign = ac.name.toLowerCase().replace(/\s+/g, "_");
      setCampaignForm(prev => ({
        ...prev,
        campaign_name: ac.name,
        utm_campaign: utmCampaign,
        base_url: prev.base_url || "https://mytradingmate.com/sales",
        utm_medium: prev.utm_medium || "referral",
      }));
    }
  };

  const handleEditCampaign = (contactId: string, campaign: ContactCampaign) => {
    setShowCampaignForm(contactId);
    setSelectedAdminCampaign("");
    setEditingCampaignId(campaign.id);
    setCampaignForm({
      campaign_name: campaign.campaign_name || "",
      utm_campaign: campaign.utm_campaign || "",
      utm_source: campaign.utm_source || "",
      utm_medium: campaign.utm_medium || "",
      utm_content: campaign.utm_content || "",
      utm_term: campaign.utm_term || "",
      base_url: campaign.base_url || "",
      cost: campaign.cost || 0,
      cost_currency: campaign.cost_currency || "USD",
      date_paid: campaign.date_paid || "",
      start_date: campaign.start_date || "",
      end_date: campaign.end_date || "",
      status: campaign.status || "active",
      notes: campaign.notes || "",
    });
  };

  const handleSaveCampaign = async (contactId: string) => {
    if (!campaignForm.campaign_name.trim()) { toast.error("Campaign name is required"); return; }
    setSaving(true);

    const campaignPayload = {
      ...campaignForm,
      cost: campaignForm.cost || 0,
      date_paid: campaignForm.date_paid || null,
      start_date: campaignForm.start_date || null,
      end_date: campaignForm.end_date || null,
    };

    if (editingCampaignId) {
      const { error: updateError } = await supabase
        .from("marketing_contact_campaigns" as any)
        .update(campaignPayload as any)
        .eq("id", editingCampaignId)
        .eq("contact_id", contactId);

      if (updateError) {
        toast.error(`Could not update campaign: ${updateError.message}`);
        setSaving(false);
        return;
      }

      toast.success("Campaign updated");
      setSaving(false);
      setShowCampaignForm(null);
      setCampaignForm(EMPTY_CAMPAIGN);
      setSelectedAdminCampaign("");
      setEditingCampaignId(null);
      fetchCampaigns(contactId);
      return;
    }

    const { data: inserted, error: insertError } = await supabase
      .from("marketing_contact_campaigns" as any)
      .insert({ ...campaignPayload, contact_id: contactId, created_by: user?.id } as any)
      .select()
      .single();

    if (insertError) {
      toast.error(`Could not add campaign: ${insertError.message}`);
      setSaving(false);
      return;
    }

    // If cost > 0, auto-create a marketing expense and notification
    if (campaignForm.cost > 0 && inserted && user) {
      const contact = contacts.find(c => c.id === contactId);
      const expenseName = `${contact?.full_name || "Contact"} — ${campaignForm.campaign_name}`;

      await supabase.from("admin_marketing_expenses" as any).insert({
        name: expenseName,
        amount: campaignForm.cost,
        currency: campaignForm.cost_currency,
        category: "Campaign",
        icon: "📣",
        expense_date: campaignForm.date_paid || format(new Date(), "yyyy-MM-dd"),
        notes: `Auto-created from marketing contact campaign. ${campaignForm.notes}`.trim(),
        contact_campaign_id: (inserted as any).id,
        created_by: user.id,
      } as any);

      // Send notification to admin
      await supabase.from("notifications" as any).insert({
        user_id: user.id,
        title: "📣 Marketing Expense Created",
        message: `${expenseName} — ${CURRENCIES.find(c => c.value === campaignForm.cost_currency)?.symbol || "$"}${campaignForm.cost.toFixed(2)} added. Complete expense details in Budget → Marketing Expenses.`,
      } as any);

      toast.success("Campaign added + marketing expense created");
    } else {
      toast.success("Campaign added");
    }

    setSaving(false);
    setShowCampaignForm(null);
    setCampaignForm(EMPTY_CAMPAIGN);
    setSelectedAdminCampaign("");
    setEditingCampaignId(null);
    fetchCampaigns(contactId);
  };

  const handleDeleteCampaign = async (campaignId: string, contactId: string) => {
    await supabase.from("marketing_contact_campaigns" as any).delete().eq("id", campaignId);
    toast.success("Campaign removed"); fetchCampaigns(contactId);
  };

  // --- Results handlers ---
  const handleAddResult = async (contactId: string) => {
    setSaving(true);
    await supabase.from("marketing_contact_results" as any).insert({
      ...resultForm, contact_id: contactId, created_by: user?.id,
    } as any);
    toast.success("Result recorded"); setSaving(false); setShowResultForm(null); setResultForm(EMPTY_RESULT);
    fetchResults(contactId);
  };

  const handleDeleteResult = async (resultId: string, contactId: string) => {
    await supabase.from("marketing_contact_results" as any).delete().eq("id", resultId);
    toast.success("Result deleted"); fetchResults(contactId);
  };

  const getTotals = (contactId: string) => {
    const r = results[contactId] || [];
    return {
      clicks: r.reduce((s, x) => s + x.clicks, 0),
      signups: r.reduce((s, x) => s + x.signups, 0),
      subscriptions: r.reduce((s, x) => s + x.subscriptions, 0),
      revenue: r.reduce((s, x) => s + x.revenue, 0),
    };
  };

  const getCampaignTotalCost = (contactId: string) => {
    return (campaigns[contactId] || []).reduce((s, c) => s + c.cost, 0);
  };

  if (loading) {
    return <div className="flex items-center justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-4 mt-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Link2 className="w-4 h-4 text-primary" /> Marketing Contacts & UTM Links
        </h3>
        <button onClick={() => { setShowForm(true); setEditingId(null); setForm(EMPTY_CONTACT); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
          <Plus className="w-3.5 h-3.5" /> Create Marketing Contact
        </button>
      </div>

      {/* Create / Edit Contact Form */}
      {showForm && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-foreground">{editingId ? "Edit Contact" : "New Marketing Contact"}</h4>
            <button onClick={() => { setShowForm(false); setEditingId(null); }} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { label: "Full Name *", key: "full_name" }, { label: "Email", key: "email" }, { label: "Phone", key: "phone" },
              { label: "Company", key: "company" }, { label: "Website", key: "website" }, { label: "Country", key: "location_country" },
              { label: "State / Region", key: "location_state" },
            ].map(f => (
              <div key={f.key}>
                <label className="text-xs text-muted-foreground">{f.label}</label>
                <input value={(form as any)[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                  className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
              </div>
            ))}
            <div>
              <label className="text-xs text-muted-foreground">Status</label>
              <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))}
                className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground">
                <option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option>
              </select>
            </div>
          </div>

          {/* UTM & Campaign Details */}
          <div className="border-t border-border pt-3">
            <p className="text-xs font-medium text-muted-foreground mb-2">Campaign / UTM Setup</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { label: "Base URL", key: "base_url", placeholder: "https://mytradingmate.com/sales" },
                { label: "UTM Campaign", key: "utm_campaign" }, { label: "UTM Source", key: "utm_source" },
                { label: "UTM Medium", key: "utm_medium" }, { label: "UTM Content", key: "utm_content" }, { label: "UTM Term", key: "utm_term" },
              ].map(f => (
                <div key={f.key}>
                  <label className="text-xs text-muted-foreground">{f.label}</label>
                  <input value={(form as any)[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                    placeholder={f.placeholder || ""}
                    className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
                </div>
              ))}
              <div>
                <label className="text-xs text-muted-foreground">Campaign Start</label>
                <input type="date" value={form.campaign_start_date} onChange={e => setForm(p => ({ ...p, campaign_start_date: e.target.value }))}
                  className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Campaign End</label>
                <input type="date" value={form.campaign_end_date} onChange={e => setForm(p => ({ ...p, campaign_end_date: e.target.value }))}
                  className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs text-muted-foreground">Notes</label>
            <textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} rows={3}
              className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground resize-none" />
          </div>

          <div className="flex justify-end gap-2">
            <button onClick={() => { setShowForm(false); setEditingId(null); }} className="px-4 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground border border-border">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="px-4 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {saving ? "Saving..." : editingId ? "Update Contact" : "Create Contact"}
            </button>
          </div>
        </div>
      )}

      {/* Contact Cards */}
      {contacts.length === 0 && !showForm && (
        <div className="bg-muted/30 border border-border rounded-xl p-6 text-center text-sm text-muted-foreground">
          No marketing contacts yet. Create one to start tracking UTM campaigns.
        </div>
      )}

      {contacts.map(c => {
        const isExpanded = expandedId === c.id;
        const totals = getTotals(c.id);
        const contactCampaigns = campaigns[c.id] || [];
        const contactResults = results[c.id] || [];
        const totalCost = getCampaignTotalCost(c.id);

        return (
          <div key={c.id} className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="p-4 flex items-center justify-between cursor-pointer" onClick={() => toggleExpand(c.id)}>
              <div className="flex items-center gap-3 min-w-0">
                <div className={cn("w-2 h-2 rounded-full shrink-0", c.status === "active" ? "bg-emerald-500" : c.status === "paused" ? "bg-yellow-500" : "bg-muted-foreground")} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate flex items-center gap-1.5">{c.full_name || "Unnamed"}{c.locked && <Lock className="w-3.5 h-3.5 text-primary shrink-0" />}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {c.company && `${c.company} · `}{contactCampaigns.length > 0 ? `${contactCampaigns.length} campaign${contactCampaigns.length > 1 ? "s" : ""}` : "No campaigns"}
                    {totalCost > 0 && <span className="ml-1 text-primary"> · ${totalCost.toFixed(2)} spent</span>}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isExpanded && contactResults.length > 0 && (
                  <div className="hidden md:flex items-center gap-3 text-xs mr-3">
                    <span className="text-muted-foreground">{totals.clicks} clicks</span>
                    <span className="text-accent">{totals.signups} signups</span>
                    <span className="text-emerald-500">${totals.revenue.toFixed(2)}</span>
                  </div>
                )}
                <button onClick={e => toggleLock(c.id, e)} className={cn("p-1.5 rounded-md hover:bg-muted", c.locked ? "text-primary" : "text-muted-foreground hover:text-foreground")} title={c.locked ? "Unlock" : "Lock"}>
                  {c.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                <button onClick={e => { e.stopPropagation(); handleEdit(c); }} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground" title="Edit">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button onClick={e => { e.stopPropagation(); handleDelete(c.id); }} className="p-1.5 rounded-md hover:bg-muted text-destructive/70 hover:text-destructive" title="Delete">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
              </div>
            </div>

            {isExpanded && (
              <div className="border-t border-border p-4 space-y-4 animate-fade-in">
                {/* Contact Info */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  {c.email && <div><span className="text-muted-foreground">Email:</span> <span className="text-foreground">{c.email}</span></div>}
                  {c.phone && <div><span className="text-muted-foreground">Phone:</span> <span className="text-foreground">{c.phone}</span></div>}
                  {c.website && <div><span className="text-muted-foreground">Website:</span> <span className="text-foreground">{c.website}</span></div>}
                  {c.location_country && <div><span className="text-muted-foreground">Location:</span> <span className="text-foreground">{c.location_state ? `${c.location_state}, ` : ""}{c.location_country}</span></div>}
                </div>

                {c.notes && (
                  <div className="bg-muted/20 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground mb-1">Notes:</p>
                    <p className="text-xs text-foreground whitespace-pre-wrap">{c.notes}</p>
                  </div>
                )}

                {/* Campaigns Section */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h5 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <Megaphone className="w-3.5 h-3.5 text-primary" /> Campaigns
                    </h5>
                    <button
                      onClick={() => {
                        const shouldClose = showCampaignForm === c.id && !editingCampaignId;
                        setShowCampaignForm(shouldClose ? null : c.id);
                        setEditingCampaignId(null);
                        setCampaignForm(EMPTY_CAMPAIGN);
                        setSelectedAdminCampaign("");
                      }}
                      className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-primary/10 text-primary hover:bg-primary/20"
                    >
                      <Plus className="w-3 h-3" /> {showCampaignForm === c.id && editingCampaignId ? "New Campaign" : "Add Campaign"}
                    </button>
                  </div>

                  {/* Add Campaign Form */}
                  {showCampaignForm === c.id && (
                    <div className="bg-muted/30 rounded-lg p-3 mb-3 space-y-3 animate-fade-in">
                      <p className="text-[10px] font-medium text-foreground">{editingCampaignId ? "Edit Campaign" : "Add Campaign"}</p>

                      {/* Link to existing campaign */}
                      {!editingCampaignId && adminCampaigns.length > 0 && (
                        <div>
                          <label className="text-[10px] text-muted-foreground">Link Existing Campaign (optional)</label>
                          <select value={selectedAdminCampaign} onChange={e => handleSelectAdminCampaign(e.target.value)}
                            className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1.5 text-xs text-foreground">
                            <option value="">— Select or type custom below —</option>
                            {adminCampaigns.map(ac => (
                              <option key={ac.id} value={ac.id}>{ac.name} ({ac.status})</option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[10px] text-muted-foreground">Campaign Name *</label>
                          <input value={campaignForm.campaign_name} onChange={e => setCampaignForm(p => ({ ...p, campaign_name: e.target.value }))}
                            className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Cost Paid</label>
                          <div className="flex gap-1 mt-0.5">
                            <select value={campaignForm.cost_currency} onChange={e => setCampaignForm(p => ({ ...p, cost_currency: e.target.value }))}
                              className="w-16 bg-muted border border-border rounded-lg px-1 py-1 text-xs text-foreground">
                              {CURRENCIES.map(cu => <option key={cu.value} value={cu.value}>{cu.value}</option>)}
                            </select>
                            <input type="number" step="0.01" value={campaignForm.cost || ""} onChange={e => setCampaignForm(p => ({ ...p, cost: parseFloat(e.target.value) || 0 }))}
                              placeholder="0.00" className="flex-1 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground font-mono" />
                          </div>
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Date Paid</label>
                          <input type="date" value={campaignForm.date_paid || ""} onChange={e => setCampaignForm(p => ({ ...p, date_paid: e.target.value }))}
                            className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                        </div>
                      </div>

                      {/* UTM Fields */}
                      <div>
                        <p className="text-[10px] font-medium text-muted-foreground mb-1">UTM Parameters</p>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                          {[
                            { label: "Base URL", key: "base_url", placeholder: "https://mytradingmate.com/sales" },
                            { label: "Campaign", key: "utm_campaign", placeholder: "e.g. summer_launch" },
                            { label: "Source", key: "utm_source", placeholder: "e.g. instagram" },
                            { label: "Medium", key: "utm_medium", placeholder: "e.g. social" },
                            { label: "Content", key: "utm_content", placeholder: "e.g. banner" },
                            { label: "Term", key: "utm_term", placeholder: "e.g. trading" },
                          ].map(f => (
                            <div key={f.key}>
                              <label className="text-[10px] text-muted-foreground">{f.label}</label>
                              <input value={(campaignForm as any)[f.key]} onChange={e => setCampaignForm(p => ({ ...p, [f.key]: e.target.value }))}
                                placeholder={f.placeholder} className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground" />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <div>
                          <label className="text-[10px] text-muted-foreground">Start Date</label>
                          <input type="date" value={campaignForm.start_date || ""} onChange={e => setCampaignForm(p => ({ ...p, start_date: e.target.value }))}
                            className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">End Date</label>
                          <input type="date" value={campaignForm.end_date || ""} onChange={e => setCampaignForm(p => ({ ...p, end_date: e.target.value }))}
                            className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Status</label>
                          <select value={campaignForm.status} onChange={e => setCampaignForm(p => ({ ...p, status: e.target.value }))}
                            className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground">
                            <option value="active">Active</option>
                            <option value="paused">Paused</option>
                            <option value="completed">Completed</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Notes</label>
                          <input value={campaignForm.notes} onChange={e => setCampaignForm(p => ({ ...p, notes: e.target.value }))}
                            className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                        </div>
                      </div>

                      {/* UTM Preview */}
                      {(campaignForm.utm_campaign || campaignForm.utm_source) && (
                        <div className="bg-muted/50 rounded-lg p-2 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] text-muted-foreground mb-0.5">Generated Link:</p>
                            <code className="text-[10px] text-foreground break-all">{generateUtmLink(campaignForm)}</code>
                          </div>
                          <button onClick={() => copyLink(campaignForm)} className="shrink-0 p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground" title="Copy link">
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => {
                            setShowCampaignForm(null);
                            setEditingCampaignId(null);
                            setCampaignForm(EMPTY_CAMPAIGN);
                            setSelectedAdminCampaign("");
                          }}
                          className="px-3 py-1 rounded text-xs text-muted-foreground hover:text-foreground border border-border"
                        >
                          Cancel
                        </button>
                        <button onClick={() => handleSaveCampaign(c.id)} disabled={saving}
                          className="px-3 py-1 rounded text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                          {saving ? "Saving..." : editingCampaignId ? "Update Campaign" : "Add Campaign"}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Campaign Cards */}
                  {contactCampaigns.length > 0 ? (
                    <div className="space-y-2">
                      {contactCampaigns.map(camp => (
                        <div key={camp.id} className="bg-muted/20 border border-border/50 rounded-lg p-3">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <p className="text-xs font-semibold text-foreground">{camp.campaign_name}</p>
                              <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                                <span className={cn("px-1.5 py-0.5 rounded-full", camp.status === "active" ? "bg-emerald-500/10 text-emerald-500" : "bg-muted text-muted-foreground")}>{camp.status}</span>
                                {camp.start_date && <span>Start: {camp.start_date}</span>}
                                {camp.end_date && <span>End: {camp.end_date}</span>}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {camp.cost > 0 && (
                                <span className="text-xs font-mono font-medium text-primary flex items-center gap-0.5">
                                  <DollarSign className="w-3 h-3" />
                                  {camp.cost.toFixed(2)}
                                  {camp.date_paid && <span className="text-[10px] text-muted-foreground ml-1">({camp.date_paid})</span>}
                                </span>
                              )}
                              <button
                                onClick={() => {
                                  if (c.locked) {
                                    toast.error("Contact is locked. Unlock to edit campaigns.");
                                    return;
                                  }
                                  handleEditCampaign(c.id, camp);
                                }}
                                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                                title="Edit Campaign"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button onClick={() => copyLink(camp)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground" title="Copy UTM Link">
                                <Copy className="w-3 h-3" />
                              </button>
                              <button onClick={() => handleDeleteCampaign(camp.id, c.id)} className="p-1 rounded hover:bg-muted text-destructive/50 hover:text-destructive">
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          {(camp.utm_campaign || camp.utm_source) && (
                            <code className="text-[10px] text-muted-foreground break-all block">{generateUtmLink(camp)}</code>
                          )}
                          {camp.notes && <p className="text-[10px] text-muted-foreground mt-1">{camp.notes}</p>}

                          {/* Live Analytics */}
                          {(camp.utm_campaign || camp.utm_source) && (
                            <div className="mt-2 border-t border-border/30 pt-2">
                              <div className="flex items-center justify-between mb-1.5">
                                <p className="text-[10px] font-semibold text-foreground flex items-center gap-1">
                                  <Activity className="w-3 h-3 text-primary" /> Live Analytics
                                </p>
                                <button
                                  onClick={() => fetchLiveStats(camp)}
                                  disabled={loadingStats[camp.id]}
                                  className="text-[10px] px-2 py-0.5 rounded bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-50"
                                >
                                  {loadingStats[camp.id] ? "Loading..." : liveStats[camp.id] ? "Refresh" : "Load Stats"}
                                </button>
                              </div>
                              {liveStats[camp.id] && (
                                <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
                                  {[
                                    { label: "Page Views", value: liveStats[camp.id].page_views, color: "text-primary" },
                                    { label: "CTA Clicks", value: liveStats[camp.id].cta_clicks, color: "text-primary" },
                                    { label: "Form Opens", value: liveStats[camp.id].form_opens, color: "text-primary" },
                                    { label: "Signups (event)", value: liveStats[camp.id].signups, color: "text-primary" },
                                    { label: "Trial Signups", value: liveStats[camp.id].trial_signups, color: "text-primary" },
                                    { label: "Total Events", value: liveStats[camp.id].total_events, color: "text-muted-foreground" },
                                  ].map(s => (
                                    <div key={s.label} className="bg-muted/30 rounded-lg p-1.5 text-center">
                                      <p className={cn("text-sm font-bold font-mono", s.color)}>{s.value}</p>
                                      <p className="text-[9px] text-muted-foreground">{s.label}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {!liveStats[camp.id] && !loadingStats[camp.id] && (
                                <p className="text-[10px] text-muted-foreground text-center py-1">Click "Load Stats" to see live data from this link</p>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground text-center py-2">No campaigns assigned yet.</p>
                  )}
                </div>

                {/* Results Section */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h5 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5 text-primary" /> Results Tracking
                    </h5>
                    <button onClick={() => { setShowResultForm(showResultForm === c.id ? null : c.id); setResultForm(EMPTY_RESULT); }}
                      className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-accent/10 text-accent hover:bg-accent/20">
                      <Plus className="w-3 h-3" /> Add Result
                    </button>
                  </div>

                  {showResultForm === c.id && (
                    <div className="bg-muted/30 rounded-lg p-3 mb-3 space-y-3 animate-fade-in">
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {[
                          { label: "Date", key: "result_date", type: "date" },
                          { label: "Clicks", key: "clicks", type: "number" },
                          { label: "Signups", key: "signups", type: "number" },
                          { label: "Subscriptions", key: "subscriptions", type: "number" },
                          { label: "Revenue ($)", key: "revenue", type: "number" },
                          { label: "Notes", key: "notes", type: "text" },
                        ].map(f => (
                          <div key={f.key}>
                            <label className="text-[10px] text-muted-foreground">{f.label}</label>
                            <input type={f.type} step={f.type === "number" ? "0.01" : undefined}
                              value={(resultForm as any)[f.key]}
                              onChange={e => setResultForm(p => ({ ...p, [f.key]: f.type === "number" ? (parseFloat(e.target.value) || 0) : e.target.value }))}
                              className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-end gap-2">
                        <button onClick={() => setShowResultForm(null)} className="px-3 py-1 rounded text-xs text-muted-foreground hover:text-foreground border border-border">Cancel</button>
                        <button onClick={() => handleAddResult(c.id)} disabled={saving}
                          className="px-3 py-1 rounded text-xs font-medium bg-accent text-accent-foreground hover:bg-accent/90 disabled:opacity-50">
                          {saving ? "Saving..." : "Save Result"}
                        </button>
                      </div>
                    </div>
                  )}

                  {contactResults.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-border text-muted-foreground">
                            <th className="text-left px-2 py-1.5 font-medium">Date</th>
                            <th className="text-right px-2 py-1.5 font-medium">Clicks</th>
                            <th className="text-right px-2 py-1.5 font-medium">Signups</th>
                            <th className="text-right px-2 py-1.5 font-medium">Subs</th>
                            <th className="text-right px-2 py-1.5 font-medium">Revenue</th>
                            <th className="text-left px-2 py-1.5 font-medium">Notes</th>
                            <th className="w-8"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {contactResults.map(r => (
                            <tr key={r.id} className="border-b border-border/50 hover:bg-muted/20">
                              <td className="px-2 py-1.5 text-foreground">{r.result_date}</td>
                              <td className="px-2 py-1.5 text-right text-foreground">{r.clicks}</td>
                              <td className="px-2 py-1.5 text-right text-accent font-medium">{r.signups}</td>
                              <td className="px-2 py-1.5 text-right text-emerald-500 font-medium">{r.subscriptions}</td>
                              <td className="px-2 py-1.5 text-right text-primary font-medium">${r.revenue.toFixed(2)}</td>
                              <td className="px-2 py-1.5 text-muted-foreground truncate max-w-[150px]">{r.notes}</td>
                              <td className="px-1">
                                <button onClick={() => handleDeleteResult(r.id, c.id)} className="p-1 rounded hover:bg-muted text-destructive/50 hover:text-destructive">
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </td>
                            </tr>
                          ))}
                          <tr className="bg-muted/30 font-medium">
                            <td className="px-2 py-1.5 text-foreground">Totals</td>
                            <td className="px-2 py-1.5 text-right text-foreground">{totals.clicks}</td>
                            <td className="px-2 py-1.5 text-right text-accent">{totals.signups}</td>
                            <td className="px-2 py-1.5 text-right text-emerald-500">{totals.subscriptions}</td>
                            <td className="px-2 py-1.5 text-right text-primary">${totals.revenue.toFixed(2)}</td>
                            <td colSpan={2}></td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground text-center py-3">No results recorded yet.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default MarketingContacts;
