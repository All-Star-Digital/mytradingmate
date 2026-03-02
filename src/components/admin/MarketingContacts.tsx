import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Copy, Trash2, ChevronDown, ChevronUp, Link2, BarChart3, Loader2, Pencil, X, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { format } from "date-fns";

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

const EMPTY_CONTACT = {
  full_name: "",
  email: "",
  phone: "",
  company: "",
  website: "",
  location_country: "",
  location_state: "",
  notes: "",
  utm_campaign: "",
  utm_source: "",
  utm_medium: "",
  utm_content: "",
  utm_term: "",
  campaign_start_date: "",
  campaign_end_date: "",
  status: "active",
  base_url: "",
};

const EMPTY_RESULT = {
  result_date: format(new Date(), "yyyy-MM-dd"),
  clicks: 0,
  signups: 0,
  subscriptions: 0,
  revenue: 0,
  notes: "",
};

const MarketingContacts = () => {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<MarketingContact[]>([]);
  const [results, setResults] = useState<Record<string, ContactResult[]>>({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_CONTACT);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [resultForm, setResultForm] = useState(EMPTY_RESULT);
  const [showResultForm, setShowResultForm] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchContacts();
  }, []);

  const fetchContacts = async () => {
    setLoading(true);
    const { data } = await supabase.from("marketing_contacts" as any).select("*").order("created_at", { ascending: false });
    setContacts((data as any[]) || []);
    setLoading(false);
  };

  const fetchResults = async (contactId: string) => {
    const { data } = await supabase.from("marketing_contact_results" as any).select("*").eq("contact_id", contactId).order("result_date", { ascending: false });
    setResults(prev => ({ ...prev, [contactId]: (data as any[]) || [] }));
  };

  const toggleExpand = (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
    } else {
      setExpandedId(id);
      if (!results[id]) fetchResults(id);
    }
  };

  const generateUtmLink = (c: typeof form) => {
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

  const copyLink = (c: MarketingContact) => {
    navigator.clipboard.writeText(generateUtmLink(c));
    toast.success("UTM link copied!");
  };

  const handleSave = async () => {
    if (!form.full_name.trim()) {
      toast.error("Name is required");
      return;
    }
    setSaving(true);

    if (editingId) {
      await supabase.from("marketing_contacts" as any).update({
        ...form,
        campaign_start_date: form.campaign_start_date || null,
        campaign_end_date: form.campaign_end_date || null,
      } as any).eq("id", editingId);
      toast.success("Contact updated");
    } else {
      await supabase.from("marketing_contacts" as any).insert({
        ...form,
        campaign_start_date: form.campaign_start_date || null,
        campaign_end_date: form.campaign_end_date || null,
        created_by: user?.id,
      } as any);
      toast.success("Contact created");
    }

    setSaving(false);
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_CONTACT);
    fetchContacts();
  };

  const handleEdit = (c: MarketingContact) => {
    setForm({
      full_name: c.full_name,
      email: c.email,
      phone: c.phone,
      company: c.company,
      website: c.website,
      location_country: c.location_country,
      location_state: c.location_state,
      notes: c.notes,
      utm_campaign: c.utm_campaign,
      utm_source: c.utm_source,
      utm_medium: c.utm_medium,
      utm_content: c.utm_content,
      utm_term: c.utm_term,
      campaign_start_date: c.campaign_start_date || "",
      campaign_end_date: c.campaign_end_date || "",
      status: c.status,
      base_url: c.base_url,
    });
    setEditingId(c.id);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this marketing contact?")) return;
    await supabase.from("marketing_contacts" as any).delete().eq("id", id);
    toast.success("Deleted");
    fetchContacts();
  };

  const handleAddResult = async (contactId: string) => {
    setSaving(true);
    await supabase.from("marketing_contact_results" as any).insert({
      ...resultForm,
      contact_id: contactId,
      created_by: user?.id,
    } as any);
    toast.success("Result recorded");
    setSaving(false);
    setShowResultForm(null);
    setResultForm(EMPTY_RESULT);
    fetchResults(contactId);
  };

  const handleDeleteResult = async (resultId: string, contactId: string) => {
    await supabase.from("marketing_contact_results" as any).delete().eq("id", resultId);
    toast.success("Result deleted");
    fetchResults(contactId);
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

  if (loading) {
    return <div className="flex items-center justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-4 mt-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Link2 className="w-4 h-4 text-primary" /> Marketing Contacts & UTM Links
        </h3>
        <button
          onClick={() => { setShowForm(true); setEditingId(null); setForm(EMPTY_CONTACT); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Create Marketing Contact
        </button>
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-foreground">{editingId ? "Edit Contact" : "New Marketing Contact"}</h4>
            <button onClick={() => { setShowForm(false); setEditingId(null); }} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
          </div>

          {/* Contact Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Full Name *</label>
              <input value={form.full_name} onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))} className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Email</label>
              <input value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Phone</label>
              <input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Company</label>
              <input value={form.company} onChange={e => setForm(p => ({ ...p, company: e.target.value }))} className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Website</label>
              <input value={form.website} onChange={e => setForm(p => ({ ...p, website: e.target.value }))} className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Status</label>
              <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))} className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground">
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Country</label>
              <input value={form.location_country} onChange={e => setForm(p => ({ ...p, location_country: e.target.value }))} className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">State / Region</label>
              <input value={form.location_state} onChange={e => setForm(p => ({ ...p, location_state: e.target.value }))} className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
            </div>
          </div>

          {/* UTM Parameters */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">UTM Parameters</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Base URL</label>
                <input value={form.base_url} onChange={e => setForm(p => ({ ...p, base_url: e.target.value }))} placeholder="https://mytradingmate.com/sales" className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Campaign</label>
                <input value={form.utm_campaign} onChange={e => setForm(p => ({ ...p, utm_campaign: e.target.value }))} placeholder="e.g. summer_launch" className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Source</label>
                <input value={form.utm_source} onChange={e => setForm(p => ({ ...p, utm_source: e.target.value }))} placeholder="e.g. instagram" className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Medium</label>
                <input value={form.utm_medium} onChange={e => setForm(p => ({ ...p, utm_medium: e.target.value }))} placeholder="e.g. social, paid, email" className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Content</label>
                <input value={form.utm_content} onChange={e => setForm(p => ({ ...p, utm_content: e.target.value }))} placeholder="e.g. banner_ad" className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Term</label>
                <input value={form.utm_term} onChange={e => setForm(p => ({ ...p, utm_term: e.target.value }))} placeholder="e.g. trading+app" className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground" />
              </div>
            </div>
          </div>

          {/* Campaign Dates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Campaign Start Date</label>
              <input type="date" value={form.campaign_start_date} onChange={e => setForm(p => ({ ...p, campaign_start_date: e.target.value }))} className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Campaign End Date</label>
              <input type="date" value={form.campaign_end_date} onChange={e => setForm(p => ({ ...p, campaign_end_date: e.target.value }))} className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-1.5 text-sm text-foreground" />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs text-muted-foreground">Notes</label>
            <textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} rows={3} className="w-full mt-1 bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground resize-none" />
          </div>

          {/* Preview */}
          {(form.utm_campaign || form.utm_source) && (
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-1">Generated UTM Link:</p>
              <code className="text-xs text-foreground break-all">{generateUtmLink(form)}</code>
            </div>
          )}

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
        const contactResults = results[c.id] || [];

        return (
          <div key={c.id} className="bg-card border border-border rounded-xl overflow-hidden">
            {/* Header */}
            <div className="p-4 flex items-center justify-between cursor-pointer" onClick={() => toggleExpand(c.id)}>
              <div className="flex items-center gap-3 min-w-0">
                <div className={cn("w-2 h-2 rounded-full shrink-0", c.status === "active" ? "bg-emerald-500" : c.status === "paused" ? "bg-yellow-500" : "bg-muted-foreground")} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{c.full_name || "Unnamed"}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {c.company && `${c.company} · `}{c.utm_campaign && `Campaign: ${c.utm_campaign}`}{!c.utm_campaign && !c.company && "No campaign set"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isExpanded && contactResults.length > 0 && (
                  <div className="hidden md:flex items-center gap-3 text-xs mr-3">
                    <span className="text-muted-foreground">{totals.clicks} clicks</span>
                    <span className="text-accent">{totals.signups} signups</span>
                    <span className="text-emerald-500">{totals.subscriptions} subs</span>
                    <span className="text-primary font-medium">${totals.revenue.toFixed(2)}</span>
                  </div>
                )}
                <button onClick={e => { e.stopPropagation(); copyLink(c); }} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground" title="Copy UTM Link">
                  <Copy className="w-3.5 h-3.5" />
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

            {/* Expanded Details */}
            {isExpanded && (
              <div className="border-t border-border p-4 space-y-4 animate-fade-in">
                {/* Contact Info */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  {c.email && <div><span className="text-muted-foreground">Email:</span> <span className="text-foreground">{c.email}</span></div>}
                  {c.phone && <div><span className="text-muted-foreground">Phone:</span> <span className="text-foreground">{c.phone}</span></div>}
                  {c.website && <div><span className="text-muted-foreground">Website:</span> <span className="text-foreground">{c.website}</span></div>}
                  {c.location_country && <div><span className="text-muted-foreground">Location:</span> <span className="text-foreground">{c.location_state ? `${c.location_state}, ` : ""}{c.location_country}</span></div>}
                  {c.campaign_start_date && <div><span className="text-muted-foreground">Start:</span> <span className="text-foreground">{c.campaign_start_date}</span></div>}
                  {c.campaign_end_date && <div><span className="text-muted-foreground">End:</span> <span className="text-foreground">{c.campaign_end_date}</span></div>}
                </div>

                {/* UTM Link */}
                <div className="bg-muted/30 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">UTM Link:</p>
                  <div className="flex items-center gap-2">
                    <code className="text-xs text-foreground break-all flex-1">{generateUtmLink(c)}</code>
                    <button onClick={() => copyLink(c)} className="shrink-0 px-2 py-1 rounded text-xs bg-primary/10 text-primary hover:bg-primary/20">Copy</button>
                  </div>
                </div>

                {c.notes && (
                  <div className="bg-muted/20 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground mb-1">Notes:</p>
                    <p className="text-xs text-foreground whitespace-pre-wrap">{c.notes}</p>
                  </div>
                )}

                {/* Results Section */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h5 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5 text-primary" /> Results Tracking
                    </h5>
                    <button
                      onClick={() => { setShowResultForm(showResultForm === c.id ? null : c.id); setResultForm(EMPTY_RESULT); }}
                      className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-accent/10 text-accent hover:bg-accent/20"
                    >
                      <Plus className="w-3 h-3" /> Add Result
                    </button>
                  </div>

                  {/* Add Result Form */}
                  {showResultForm === c.id && (
                    <div className="bg-muted/30 rounded-lg p-3 mb-3 space-y-3 animate-fade-in">
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[10px] text-muted-foreground">Date</label>
                          <input type="date" value={resultForm.result_date} onChange={e => setResultForm(p => ({ ...p, result_date: e.target.value }))} className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Clicks</label>
                          <input type="number" value={resultForm.clicks} onChange={e => setResultForm(p => ({ ...p, clicks: parseInt(e.target.value) || 0 }))} className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Signups</label>
                          <input type="number" value={resultForm.signups} onChange={e => setResultForm(p => ({ ...p, signups: parseInt(e.target.value) || 0 }))} className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Subscriptions</label>
                          <input type="number" value={resultForm.subscriptions} onChange={e => setResultForm(p => ({ ...p, subscriptions: parseInt(e.target.value) || 0 }))} className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Revenue ($)</label>
                          <input type="number" step="0.01" value={resultForm.revenue} onChange={e => setResultForm(p => ({ ...p, revenue: parseFloat(e.target.value) || 0 }))} className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">Notes</label>
                          <input value={resultForm.notes} onChange={e => setResultForm(p => ({ ...p, notes: e.target.value }))} className="w-full mt-0.5 bg-muted border border-border rounded-lg px-2 py-1 text-xs text-foreground" />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button onClick={() => setShowResultForm(null)} className="px-3 py-1 rounded text-xs text-muted-foreground hover:text-foreground border border-border">Cancel</button>
                        <button onClick={() => handleAddResult(c.id)} disabled={saving} className="px-3 py-1 rounded text-xs font-medium bg-accent text-accent-foreground hover:bg-accent/90 disabled:opacity-50">
                          {saving ? "Saving..." : "Save Result"}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Results Table */}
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
                          {/* Totals Row */}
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
