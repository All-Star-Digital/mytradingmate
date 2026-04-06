import { useState, useEffect, useRef } from "react";
import InlineEmojiButton from "./InlineEmojiButton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Users, Plus, Search, Phone, Mail, Globe, Building2,
  ChevronDown, ArrowLeft, Send, Pencil, Trash2, Clock,
  StickyNote, PhoneCall, MailOpen, Video, Calendar, Tag, X, Save, Loader2,
  Lock, Unlock, FileUp, Paperclip, Download, File as FileIcon, CalendarPlus, Edit2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { format, formatDistanceToNow } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarUI } from "@/components/ui/calendar";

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
  locked: boolean;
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
  { value: "appointment", label: "Appointment", icon: CalendarPlus, color: "text-cyan-500" },
];

const AVATAR_COLORS = [
  "#8b5cf6", "#3b82f6", "#10b981", "#f59e0b", "#ec4899",
  "#ef4444", "#06b6d4", "#84cc16", "#f97316", "#6366f1",
];

const AdminContacts = () => {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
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

  // Appointment fields
  const [appointmentDate, setAppointmentDate] = useState<Date | undefined>(undefined);
  const [appointmentTime, setAppointmentTime] = useState("09:00");
  const [appointmentDateOpen, setAppointmentDateOpen] = useState(false);

  // File uploads
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [contactFiles, setContactFiles] = useState<{ name: string; path: string; created_at: string }[]>([]);

  // Category management
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("📁");
  const [editingCat, setEditingCat] = useState<{ id: string; name: string; icon: string } | null>(null);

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

  const fetchContactFiles = async (contactId: string) => {
    const { data } = await supabase.storage.from("contact-documents").list(`${contactId}/`, {
      sortBy: { column: "created_at", order: "desc" },
    });
    setContactFiles(
      (data || []).map(f => ({
        name: f.name,
        path: `${contactId}/${f.name}`,
        created_at: f.created_at || "",
      }))
    );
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
    if (!user || (!form.first_name.trim() && !form.business_name.trim())) { toast.error("First name or business name is required"); return; }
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
    const contact = contacts.find(c => c.id === id);
    if (contact?.locked) { toast.error("Contact is locked. Unlock to delete."); return; }
    if (!confirm("Delete this contact and all their activities?")) return;
    await supabase.from("admin_contacts" as any).delete().eq("id", id);
    toast.success("Contact deleted");
    if (selectedContact?.id === id) setSelectedContact(null);
    fetchData();
  };

  const toggleLock = async (c: Contact, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const newLocked = !c.locked;
    await supabase.from("admin_contacts" as any).update({ locked: newLocked } as any).eq("id", c.id);
    toast.success(newLocked ? "Contact locked" : "Contact unlocked");
    setContacts(prev => prev.map(ct => ct.id === c.id ? { ...ct, locked: newLocked } : ct));
    if (selectedContact?.id === c.id) setSelectedContact({ ...c, locked: newLocked });
  };

  const selectContact = (c: Contact) => {
    setSelectedContact(c);
    setActivityType("note");
    setActivitySubject("");
    setActivityBody("");
    setAppointmentDate(undefined);
    setAppointmentTime("09:00");
    fetchContactActivities(c.id);
    fetchContactFiles(c.id);
  };

  const addActivity = async () => {
    if (!user || !selectedContact || !activityBody.trim()) return;
    if (selectedContact.locked) { toast.error("Contact is locked"); return; }
    setAddingActivity(true);

    const metadata: Record<string, any> = {};

    // For appointments, also create an admin_events entry
    if (activityType === "appointment" && appointmentDate) {
      const dateStr = format(appointmentDate, "yyyy-MM-dd");
      const eventDateTime = `${dateStr}T${appointmentTime}:00`;
      metadata.appointment_date = eventDateTime;

      // Create calendar event
      await supabase.from("admin_events" as any).insert({
        created_by: user.id,
        title: activitySubject.trim() || `Appointment: ${selectedContact.first_name} ${selectedContact.last_name}`,
        description: activityBody.trim(),
        event_date: eventDateTime,
        category: "appointment",
        icon: "📅",
        color: "#06b6d4",
        reminder_days_before: 1,
        reminder_days: JSON.stringify([1, 3]),
      } as any);
    }

    const { error } = await supabase.from("admin_contact_activities" as any).insert({
      contact_id: selectedContact.id,
      created_by: user.id,
      activity_type: activityType,
      subject: activitySubject.trim(),
      body: activityBody.trim(),
      metadata,
    } as any);
    if (error) toast.error("Failed to add");
    else {
      toast.success(activityType === "appointment" ? "Appointment scheduled & added to calendar" : "Activity logged");
      setActivitySubject("");
      setActivityBody("");
      setAppointmentDate(undefined);
      setAppointmentTime("09:00");
      fetchContactActivities(selectedContact.id);
    }
    setAddingActivity(false);
  };

  const deleteActivity = async (actId: string) => {
    if (selectedContact?.locked) { toast.error("Contact is locked"); return; }
    await supabase.from("admin_contact_activities" as any).delete().eq("id", actId);
    if (selectedContact) fetchContactActivities(selectedContact.id);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length || !selectedContact || !user) return;
    if (selectedContact.locked) { toast.error("Contact is locked"); return; }
    setUploading(true);

    for (const file of Array.from(e.target.files)) {
      const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error } = await supabase.storage
        .from("contact-documents")
        .upload(`${selectedContact.id}/${safeName}`, file);
      if (error) toast.error(`Failed to upload ${file.name}`);
      else {
        // Log upload as activity
        await supabase.from("admin_contact_activities" as any).insert({
          contact_id: selectedContact.id,
          created_by: user.id,
          activity_type: "note",
          subject: `Document uploaded: ${file.name}`,
          body: `File "${file.name}" was uploaded.`,
          metadata: { file_path: `${selectedContact.id}/${safeName}`, file_name: file.name },
        } as any);
      }
    }
    toast.success("File(s) uploaded");
    fetchContactFiles(selectedContact.id);
    fetchContactActivities(selectedContact.id);
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const downloadFile = async (path: string, name: string) => {
    const { data, error } = await supabase.storage.from("contact-documents").download(path);
    if (error || !data) { toast.error("Download failed"); return; }
    const url = URL.createObjectURL(data);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteFile = async (path: string) => {
    if (selectedContact?.locked) { toast.error("Contact is locked"); return; }
    await supabase.storage.from("contact-documents").remove([path]);
    toast.success("File deleted");
    if (selectedContact) fetchContactFiles(selectedContact.id);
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

  const updateCategory = async () => {
    if (!editingCat || !editingCat.name.trim()) return;
    await supabase.from("admin_contact_categories" as any).update({
      name: editingCat.name.trim(),
      icon: editingCat.icon,
    } as any).eq("id", editingCat.id);
    setEditingCat(null);
    fetchData();
    toast.success("Category updated");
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

  const c = selectedContact;

  if (loading) return <p className="text-sm text-muted-foreground p-4">Loading contacts...</p>;

  if (c) {
    return (
      <>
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
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-foreground">{c.first_name} {c.last_name}</h2>
              {c.locked && <Lock className="w-4 h-4 text-amber-500" />}
            </div>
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
            <Button size="sm" variant="outline" onClick={() => toggleLock(c)} className="gap-1.5 text-xs">
              {c.locked ? <Lock className="w-3 h-3 text-amber-500" /> : <Unlock className="w-3 h-3" />}
              {c.locked ? "Unlock" : "Lock"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => { if (c.locked) { toast.error("Unlock to edit"); return; } openEditForm(c); }} className="gap-1.5 text-xs"><Pencil className="w-3 h-3" /> Edit</Button>
            <Button size="sm" variant="ghost" onClick={() => deleteContact(c.id)} className="text-destructive text-xs"><Trash2 className="w-3 h-3" /></Button>
          </div>
        </div>

        {/* Documents section */}
        <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Paperclip className="w-4 h-4 text-primary" /> Documents & Contracts
            </h3>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={handleFileUpload}
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || c.locked}
                className="gap-1.5 text-xs"
              >
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileUp className="w-3.5 h-3.5" />}
                Upload
              </Button>
            </div>
          </div>
          {contactFiles.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">No documents uploaded yet.</p>
          ) : (
            <div className="space-y-1.5">
              {contactFiles.map(f => (
                <div key={f.path} className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted/30 border border-border/30 group">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileIcon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="text-xs text-foreground truncate">{f.name.replace(/^\d+_/, "")}</span>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button onClick={() => downloadFile(f.path, f.name.replace(/^\d+_/, ""))} className="text-muted-foreground hover:text-primary transition-colors">
                      <Download className="w-3 h-3" />
                    </button>
                    <button onClick={() => deleteFile(f.path)} className="text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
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

          {/* Appointment date/time picker */}
          {activityType === "appointment" && (
            <div className="flex gap-3 items-end">
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">Date *</label>
                <Popover open={appointmentDateOpen} onOpenChange={setAppointmentDateOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left h-8 text-xs", !appointmentDate && "text-muted-foreground")}>
                      <Calendar className="w-3.5 h-3.5 mr-1.5" />
                      {appointmentDate ? format(appointmentDate, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <CalendarUI
                      mode="single"
                      selected={appointmentDate}
                      onSelect={(d) => { setAppointmentDate(d); setAppointmentDateOpen(false); }}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="w-28">
                <label className="text-xs text-muted-foreground mb-1 block">Time</label>
                <Input
                  type="time"
                  value={appointmentTime}
                  onChange={e => setAppointmentTime(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>
          )}

          <Input
            value={activitySubject}
            onChange={e => setActivitySubject(e.target.value)}
            placeholder={activityType === "appointment" ? "Appointment title..." : "Subject (optional)..."}
            className="h-8 text-xs"
          />
          <Textarea
            value={activityBody}
            onChange={e => setActivityBody(e.target.value)}
            placeholder={`Add ${ACTIVITY_TYPES.find(a => a.value === activityType)?.label.toLowerCase()} details...`}
            className="text-xs min-h-[80px] resize-none"
          />
          <Button
            size="sm"
            onClick={addActivity}
            disabled={addingActivity || !activityBody.trim() || (activityType === "appointment" && !appointmentDate) || c.locked}
            className="gap-1.5 text-xs"
          >
            {addingActivity ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            {activityType === "appointment" ? "Schedule Appointment" : `Log ${ACTIVITY_TYPES.find(a => a.value === activityType)?.label}`}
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
                              {act.metadata?.appointment_date && (
                                <Badge variant="secondary" className="text-[9px] py-0 gap-0.5 bg-cyan-500/15 text-cyan-500">
                                  <CalendarPlus className="w-2.5 h-2.5" /> {format(new Date(act.metadata.appointment_date), "MMM d, yyyy · h:mm a")}
                                </Badge>
                              )}
                              {act.metadata?.file_name && (
                                <Badge variant="secondary" className="text-[9px] py-0 gap-0.5">
                                  <Paperclip className="w-2.5 h-2.5" /> {act.metadata.file_name}
                                </Badge>
                              )}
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
      </>
    );
  }

  // Contact list view
  return (
    <>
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
            <div
              key={c.id}
              className="text-left bg-card border border-border rounded-xl p-4 hover:border-primary/30 hover:shadow-md transition-all group relative"
            >
              {/* Lock button on card */}
              <button
                onClick={(e) => toggleLock(c, e)}
                className="absolute top-2.5 right-2.5 p-1 rounded-md hover:bg-muted/50 transition-colors opacity-0 group-hover:opacity-100 z-10"
                title={c.locked ? "Unlock contact" : "Lock contact"}
              >
                {c.locked
                  ? <Lock className="w-3 h-3 text-amber-500" />
                  : <Unlock className="w-3 h-3 text-muted-foreground" />
                }
              </button>

              <button onClick={() => selectContact(c)} className="text-left w-full">
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0"
                    style={{ backgroundColor: c.avatar_color || "#6366f1" }}
                  >
                    {getInitials(c)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="font-semibold text-foreground text-sm truncate">{c.first_name} {c.last_name}</p>
                      {c.locked && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
                    </div>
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
            </div>
          ))}
        </div>
      )}

    </div>

    {/* Add/Edit Contact Dialog - always mounted */}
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
              <label className="text-xs text-muted-foreground mb-1 block">First Name</label>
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
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Categories</label>
            <div className="flex flex-wrap gap-1.5">
              {categories.map(cat => (
                <label key={cat.id} className={cn("flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border cursor-pointer transition-colors", form.categories.includes(cat.name) ? "bg-primary/15 border-primary/30 text-primary font-bold" : "bg-muted/30 border-border text-muted-foreground hover:text-foreground")}>
                  <Checkbox checked={form.categories.includes(cat.name)} onCheckedChange={() => toggleFormCategory(cat.name)} className="w-3 h-3" />
                  {cat.icon} {cat.name}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 flex items-center justify-between">
              <span>Notes</span>
              <InlineEmojiButton onInsert={(emoji) => setForm(p => ({ ...p, notes: p.notes + emoji }))} />
            </label>
            <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} placeholder="Additional notes..." className="text-xs min-h-[60px] resize-none" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button size="sm" onClick={saveContact} disabled={saving || (!form.first_name.trim() && !form.business_name.trim())} className="gap-1.5">
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {editingContact ? "Update" : "Add Contact"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
              editingCat?.id === cat.id ? (
                <div key={cat.id} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/30">
                  <InlineEmojiButton onInsert={(emoji) => setEditingCat(prev => prev ? { ...prev, icon: emoji } : prev)} />
                  <span className="text-lg w-6 text-center">{editingCat.icon}</span>
                  <Input value={editingCat.name} onChange={e => setEditingCat(prev => prev ? { ...prev, name: e.target.value } : prev)}
                    className="h-7 text-xs flex-1" />
                  <Button size="sm" variant="ghost" onClick={updateCategory} className="h-7 px-2"><Save className="w-3 h-3" /></Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingCat(null)} className="h-7 px-2"><X className="w-3 h-3" /></Button>
                </div>
              ) : (
                <div key={cat.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted/30 border border-border/30">
                  <span className="text-sm text-foreground">{cat.icon} {cat.name}</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setEditingCat({ id: cat.id, name: cat.name, icon: cat.icon })} className="text-muted-foreground hover:text-foreground"><Edit2 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => deleteCategory(cat.id)} className="text-muted-foreground hover:text-destructive"><X className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              )
            ))}
          </div>
          <div className="flex gap-2 items-center">
            <InlineEmojiButton onInsert={(emoji) => setNewCatIcon(emoji)} />
            <span className="text-lg w-6 text-center">{newCatIcon}</span>
            <Input value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="New category name" className="h-8 text-xs flex-1" />
            <Button size="sm" onClick={addCategory} disabled={!newCatName.trim()} className="gap-1"><Plus className="w-3.5 h-3.5" /></Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
};

export default AdminContacts;
