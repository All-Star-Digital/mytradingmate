import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Users, Plus, Search, Phone, Mail, Globe, Building2,
  ChevronDown, ArrowLeft, Send, Pencil, Trash2, Clock,
  StickyNote, PhoneCall, MailOpen, Video, Calendar, Tag, X, Save, Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { format, formatDistanceToNow } from "date-fns";

interface Contact {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  business_name: string;
  website: string;
  categories: string[];
  notes: string;
  avatar_color: string;
  created_at: string;
  updated_at: string;
}

interface Activity {
  id: string;
  contact_id: string;
  activity_type: string;
  subject: string;
  body: string;
  metadata: Record<string, any>;
  created_at: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
}

const ACTIVITY_TYPES = [
  { value: "note", label: "Note", icon: StickyNote, color: "text-amber-500" },
  { value: "email", label: "Email", icon: MailOpen, color: "text-sky-500" },
  { value: "phone_call", label: "Phone Call", icon: PhoneCall, color: "text-emerald-500" },
  { value: "meeting", label: "Meeting", icon: Video, color: "text-violet-500" },
  { value: "task", label: "Task", icon: Calendar, color: "text-rose-500" },
];

const AVATAR_COLORS = [
  "#8b5cf6", "#3b82f6", "#10b981", "#f59e0b", "#ec4899",
  "#ef4444", "#06b6d4", "#84cc16", "#f97316", "#6366f1",
];

const AdminContacts = () => {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string | null>(null);

  // Contact form
  const [formOpen, setFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [form, setForm] = useState({
    first_name: "", last_name: "", email: "", phone: "",
    business_name: "", website: "", categories: [] as string[], notes: "",
  });
  const [saving, setSaving] = useState(false);

  // Detail view
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [contactActivities, setContactActivities] = useState<Activity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  // Activity form
  const [activityType, setActivityType] = useState("note");
  const [activitySubject, setActivitySubject] = useState("");
  const [activityBody, setActivityBody] = useState("");
  const [addingActivity, setAddingActivity] = useState(false);

  // Category management
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("📁");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    const [{ data: c }, { data: cats }] = await Promise.all([
      supabase.from("admin_contacts" as any).select("*").order("created_at", { ascending: false }),
      supabase.from("admin_contact_categories" as any).select("*").order("sort_order", { ascending: true }),
    ]);
    if (c) setContacts((c as any[]).map(r => ({ ...r, categories: Array.isArray(r.categories) ? r.categories : [] })));
    if (cats) setCategories(cats as any);
    setLoading(false);
  };

  const fetchContactActivities = async (contactId: string) => {
    setLoadingActivities(true);
    const { data } = await supabase
      .from("admin_contact_activities" as any)
      .select("*")
      .eq("contact_id", contactId)
      .order("created_at", { ascending: false });
    setContactActivities((data as any) || []);
    setLoadingActivities(false);
  };

  const openAddForm = () => {
    setEditingContact(null);
    setForm({ first_name: "", last_name: "", email: "", phone: "", business_name: "", website: "", categories: [], notes: "" });
    setFormOpen(true);
  };

  const openEditForm = (c: Contact) => {
    setEditingContact(c);
    setForm({
      first_name: c.first_name, last_name: c.last_name, email: c.email,
      phone: c.phone, business_name: c.business_name, website: c.website,
      categories: c.categories, notes: c.notes,
    });
    setFormOpen(true);
  };

  const saveContact = async () => {
    if (!user || !form.first_name.trim()) { toast.error("First name is required"); return; }
    setSaving(true);

    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      business_name: form.business_name.trim(),
      website: form.website.trim(),
      categories: form.categories,
      notes: form.notes.trim(),
    };

    if (editingContact) {
      const { error } = await supabase
        .from("admin_contacts" as any)
        .update(payload as any)
        .eq("id", editingContact.id);
      if (error) toast.error("Failed to update");
      else toast.success("Contact updated");
    } else {
      const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
      const { error } = await supabase
        .from("admin_contacts" as any)
        .insert({ ...payload, created_by: user.id, avatar_color: color } as any);
      if (error) toast.error("Failed to add contact");
      else toast.success("Contact added");
    }
    setSaving(false);
    setFormOpen(false);
    fetchData();
  };

  const deleteContact = async (id: string) => {
    if (!confirm("Delete this contact and all their activities?")) return;
    await supabase.from("admin_contacts" as any).delete().eq("id", id);
    toast.success("Contact deleted");
    if (selectedContact?.id === id) setSelectedContact(null);
    fetchData();
  };

  const selectContact = (c: Contact) => {
    setSelectedContact(c);
    setActivityType("note");
    setActivitySubject("");
    setActivityBody("");
    fetchContactActivities(c.id);
  };

  const addActivity = async () => {
    if (!user || !selectedContact || !activityBody.trim()) return;
    setAddingActivity(true);
    const { error } = await supabase.from("admin_contact_activities" as any).insert({
      contact_id: selectedContact.id,
      created_by: user.id,
      activity_type: activityType,
      subject: activitySubject.trim(),
      body: activityBody.trim(),
    } as any);
    if (error) toast.error("Failed to add");
    else {
      toast.success("Activity logged");
      setActivitySubject("");
      setActivityBody("");
      fetchContactActivities(selectedContact.id);
    }
    setAddingActivity(false);
  };

  const deleteActivity = async (actId: string) => {
    await supabase.from("admin_contact_activities" as any).delete().eq("id", actId);
    if (selectedContact) fetchContactActivities(selectedContact.id);
  };

  const addCategory = async () => {
    if (!user || !newCatName.trim()) return;
    await supabase.from("admin_contact_categories" as any).insert({
      created_by: user.id,
      name: newCatName.trim(),
      icon: newCatIcon,
      sort_order: categories.length,
    } as any);
    setNewCatName("");
    setNewCatIcon("📁");
    fetchData();
    toast.success("Category added");
  };

  const deleteCategory = async (id: string) => {
    await supabase.from("admin_contact_categories" as any).delete().eq("id", id);
    fetchData();
  };

  const toggleFormCategory = (catName: string) => {
    setForm(prev => ({
      ...prev,
      categories: prev.categories.includes(catName)
        ? prev.categories.filter(c => c !== catName)
        : [...prev.categories, catName],
    }));
  };

  const getInitials = (c: Contact) =>
    `${c.first_name.charAt(0)}${c.last_name.charAt(0)}`.toUpperCase() || "?";

  const filteredContacts = contacts.filter(c => {
    const matchesSearch =
      `${c.first_name} ${c.last_name} ${c.email} ${c.business_name}`.toLowerCase().includes(search.toLowerCase());
    const matchesCat = !filterCategory || c.categories.includes(filterCategory);
    return matchesSearch && matchesCat;
  });

  if (loading) return <p className="text-sm text-muted-foreground p-4">Loading contacts...</p>;

  // Detail view
  if (selectedContact) {
    const c = selectedContact;
    return (
      <div className="space-y-6 animate-fade-in">
        <button onClick={() => setSelectedContact(null)} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Contacts
        </button>

        {/* Contact header */}
        <div className="flex items-start gap-4 bg-card border border-border rounded-2xl p-6">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-xl font-bold shrink-0"
            style={{ backgroundColor: c.avatar_color || "#6366f1" }}
          >
            {getInitials(c)}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold text-foreground">{c.first_name} {c.last_name}</h2>
            {c.business_name && <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5"><Building2 className="w-3.5 h-3.5" />{c.business_name}</p>}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {c.categories.map(cat => {
                const catObj = categories.find(cc => cc.name === cat);
                return (
                  <Badge key={cat} variant="secondary" className="text-[10px]" style={catObj?.color ? { backgroundColor: `${catObj.color}20`, color: catObj.color } : {}}>
                    {catObj?.icon || "📁"} {cat}
                  </Badge>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-4 mt-3 text-xs text-muted-foreground">
              {c.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{c.email}</span>}
              {c.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{c.phone}</span>}
              {c.website && <a href={c.website.startsWith("http") ? c.website : `https://${c.website}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary hover:underline"><Globe className="w-3 h-3" />{c.website}</a>}
            </div>
            {c.notes && <p className="text-xs text-muted-foreground mt-2 bg-muted/30 rounded-lg p-2">{c.notes}</p>}
          </div>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" variant="outline" onClick={() => openEditForm(c)} className="gap-1.5 text-xs"><Pencil className="w-3 h-3" /> Edit</Button>
            <Button size="sm" variant="ghost" onClick={() => deleteContact(c.id)} className="text-destructive text-xs"><Trash2 className="w-3 h-3" /></Button>
          </div>
        </div>

        {/* Add activity */}
        <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-foreground">Log Activity</h3>
          <div className="flex flex-wrap gap-1.5">
            {ACTIVITY_TYPES.map(at => (
              <button
                key={at.value}
                onClick={() => setActivityType(at.value)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors border",
                  activityType === at.value
                    ? "bg-primary/15 border-primary/30 text-primary font-bold"
                    : "bg-muted/30 border-border text-muted-foreground hover:text-foreground"
                )}
              >
                <at.icon className="w-3.5 h-3.5" /> {at.label}
              </button>
            ))}
          </div>
          <Input
            value={activitySubject}
            onChange={e => setActivitySubject(e.target.value)}
            placeholder="Subject (optional)..."
            className="h-8 text-xs"
          />
          <Textarea
            value={activityBody}
            onChange={e => setActivityBody(e.target.value)}
            placeholder={`Add ${ACTIVITY_TYPES.find(a => a.value === activityType)?.label.toLowerCase()} details...`}
            className="text-xs min-h-[80px] resize-none"
          />
          <Button size="sm" onClick={addActivity} disabled={addingActivity || !activityBody.trim()} className="gap-1.5 text-xs">
            {addingActivity ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Log {ACTIVITY_TYPES.find(a => a.value === activityType)?.label}
          </Button>
        </div>

        {/* Activity timeline */}
        <div>
          <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" /> Activity Timeline ({contactActivities.length})
          </h3>
          {loadingActivities ? (
            <p className="text-xs text-muted-foreground">Loading...</p>
          ) : contactActivities.length === 0 ? (
            <div className="text-center py-8 border border-border/30 rounded-xl bg-muted/10">
              <Clock className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No activities logged yet.</p>
            </div>
          ) : (
            <div className="relative">
              {/* Vertical line */}
              <div className="absolute left-5 top-0 bottom-0 w-px bg-border" />
              <div className="space-y-3">
                {contactActivities.map(act => {
                  const typeConfig = ACTIVITY_TYPES.find(t => t.value === act.activity_type) || ACTIVITY_TYPES[0];
                  return (
                    <div key={act.id} className="relative pl-12">
                      <div className={cn("absolute left-3 top-3 w-5 h-5 rounded-full bg-card border-2 border-border flex items-center justify-center z-10")}>
                        <typeConfig.icon className={cn("w-2.5 h-2.5", typeConfig.color)} />
                      </div>
                      <div className="bg-card border border-border rounded-xl p-3 group">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge variant="outline" className="text-[9px] py-0 gap-0.5">
                                <typeConfig.icon className={cn("w-2.5 h-2.5", typeConfig.color)} /> {typeConfig.label}
                              </Badge>
                              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                                <Clock className="w-2.5 h-2.5" />
                                {format(new Date(act.created_at), "MMM d, yyyy · h:mm a")}
                              </span>
                              <span className="text-[10px] text-muted-foreground/60">
                                {formatDistanceToNow(new Date(act.created_at), { addSuffix: true })}
                              </span>
                            </div>
                            {act.subject && <p className="text-sm font-medium text-foreground mt-1">{act.subject}</p>}
                            <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap">{act.body}</p>
                          </div>
                          <button
                            onClick={() => deleteActivity(act.id)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Contact list view
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" /> Business Contacts
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">{contacts.length} contacts</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setCatDialogOpen(true)} className="gap-1.5 text-xs">
            <Tag className="w-3.5 h-3.5" /> Categories
          </Button>
          <Button size="sm" onClick={openAddForm} className="gap-1.5 text-xs">
            <Plus className="w-3.5 h-3.5" /> Add Contact
          </Button>
        </div>
      </div>

      {/* Search & filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search contacts..." className="h-8 text-xs pl-8" />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          <button
            onClick={() => setFilterCategory(null)}
            className={cn("px-2.5 py-1 rounded-lg text-xs transition-colors border",
              !filterCategory ? "bg-primary/15 border-primary/30 text-primary font-bold" : "bg-muted/30 border-border text-muted-foreground hover:text-foreground"
            )}
          >
            All
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setFilterCategory(filterCategory === cat.name ? null : cat.name)}
              className={cn("px-2.5 py-1 rounded-lg text-xs transition-colors border",
                filterCategory === cat.name ? "bg-primary/15 border-primary/30 text-primary font-bold" : "bg-muted/30 border-border text-muted-foreground hover:text-foreground"
              )}
            >
              {cat.icon} {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Contact grid */}
      {filteredContacts.length === 0 ? (
        <div className="text-center py-12 border border-border/30 rounded-xl bg-muted/10">
          <Users className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">{contacts.length === 0 ? "No contacts yet. Add your first contact!" : "No contacts match your search."}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredContacts.map(c => (
            <button
              key={c.id}
              onClick={() => selectContact(c)}
              className="text-left bg-card border border-border rounded-xl p-4 hover:border-primary/30 hover:shadow-md transition-all group"
            >
              <div className="flex items-start gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0"
                  style={{ backgroundColor: c.avatar_color || "#6366f1" }}
                >
                  {getInitials(c)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground text-sm truncate">{c.first_name} {c.last_name}</p>
                  {c.business_name && <p className="text-xs text-muted-foreground truncate">{c.business_name}</p>}
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {c.categories.slice(0, 3).map(cat => {
                      const catObj = categories.find(cc => cc.name === cat);
                      return (
                        <Badge key={cat} variant="outline" className="text-[9px] py-0" style={catObj?.color ? { borderColor: `${catObj.color}40`, color: catObj.color } : {}}>
                          {catObj?.icon} {cat}
                        </Badge>
                      );
                    })}
                    {c.categories.length > 3 && <Badge variant="outline" className="text-[9px] py-0">+{c.categories.length - 3}</Badge>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 mt-3 text-[10px] text-muted-foreground">
                {c.email && <span className="flex items-center gap-0.5 truncate"><Mail className="w-2.5 h-2.5" />{c.email}</span>}
                {c.phone && <span className="flex items-center gap-0.5 shrink-0"><Phone className="w-2.5 h-2.5" />{c.phone}</span>}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Add/Edit Contact Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              {editingContact ? <Pencil className="w-4 h-4 text-primary" /> : <Plus className="w-4 h-4 text-primary" />}
              {editingContact ? "Edit Contact" : "Add New Contact"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">First Name *</label>
                <Input value={form.first_name} onChange={e => setForm(p => ({ ...p, first_name: e.target.value }))} placeholder="First name" className="h-8 text-xs" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Last Name</label>
                <Input value={form.last_name} onChange={e => setForm(p => ({ ...p, last_name: e.target.value }))} placeholder="Last name" className="h-8 text-xs" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Email</label>
                <Input value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="email@example.com" className="h-8 text-xs" type="email" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Phone</label>
                <Input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="+1 234 567 8900" className="h-8 text-xs" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Business Name</label>
                <Input value={form.business_name} onChange={e => setForm(p => ({ ...p, business_name: e.target.value }))} placeholder="Company name" className="h-8 text-xs" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Website</label>
                <Input value={form.website} onChange={e => setForm(p => ({ ...p, website: e.target.value }))} placeholder="www.example.com" className="h-8 text-xs" />
              </div>
            </div>

            {/* Categories */}
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block">Categories</label>
              <div className="flex flex-wrap gap-1.5">
                {categories.map(cat => (
                  <label
                    key={cat.id}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border cursor-pointer transition-colors",
                      form.categories.includes(cat.name)
                        ? "bg-primary/15 border-primary/30 text-primary font-bold"
                        : "bg-muted/30 border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Checkbox
                      checked={form.categories.includes(cat.name)}
                      onCheckedChange={() => toggleFormCategory(cat.name)}
                      className="w-3 h-3"
                    />
                    {cat.icon} {cat.name}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Notes</label>
              <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} placeholder="Additional notes..." className="text-xs min-h-[60px] resize-none" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={saveContact} disabled={saving || !form.first_name.trim()} className="gap-1.5">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {editingContact ? "Update" : "Add Contact"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Category Management Dialog */}
      <Dialog open={catDialogOpen} onOpenChange={setCatDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <Tag className="w-4 h-4 text-primary" /> Manage Categories
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              {categories.map(cat => (
                <div key={cat.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted/30 border border-border/30">
                  <span className="text-sm text-foreground">{cat.icon} {cat.name}</span>
                  <button onClick={() => deleteCategory(cat.id)} className="text-muted-foreground hover:text-destructive">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={newCatIcon}
                onChange={e => setNewCatIcon(e.target.value)}
                className="h-8 text-xs w-12 text-center"
                maxLength={2}
              />
              <Input
                value={newCatName}
                onChange={e => setNewCatName(e.target.value)}
                placeholder="New category name"
                className="h-8 text-xs flex-1"
              />
              <Button size="sm" onClick={addCategory} disabled={!newCatName.trim()} className="gap-1">
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminContacts;
