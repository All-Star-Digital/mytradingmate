import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Copy, Pencil, Trash2, Save, X, Lock, Unlock, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import DOMPurify from "dompurify";

// Escape user-controlled text before interpolating into raw HTML strings.
const escapeHtml = (value: string | undefined): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// Only allow safe link schemes; block javascript:, data:, etc.
const sanitizeUrl = (value: string | undefined): string => {
  const url = String(value ?? "").trim();
  if (/^https?:\/\//i.test(url) || url.startsWith("#") || url.startsWith("/")) {
    return escapeHtml(url);
  }
  return "#";
};


interface EmailCTA {
  id: string;
  name: string;
  cta_type: "button" | "block";
  button_text: string;
  button_url: string;
  button_color: string;
  button_text_color: string;
  button_border_radius: string;
  headline: string;
  subtitle: string;
  background_color: string;
  locked: boolean;
  sort_order: number;
  created_at: string;
}

const defaultCTA: Omit<EmailCTA, "id" | "created_at"> = {
  name: "",
  cta_type: "button",
  button_text: "Click Here",
  button_url: "#",
  button_color: "#0066FF",
  button_text_color: "#FFFFFF",
  button_border_radius: "8px",
  headline: "",
  subtitle: "",
  background_color: "#F5F5F5",
  locked: false,
  sort_order: 0,
};

const EmailCTALibrary = () => {
  const { user } = useAuth();
  const [ctas, setCtas] = useState<EmailCTA[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(defaultCTA);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const deleteConfirm = useDeleteConfirm();

  const fetchCtas = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("admin_email_ctas")
      .select("*")
      .order("sort_order", { ascending: true });
    setCtas((data as any as EmailCTA[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchCtas(); }, []);

  const handleCreate = async () => {
    if (!form.name.trim()) { toast.error("Name is required"); return; }
    setSaving(true);
    const { error } = await supabase.from("admin_email_ctas").insert({
      ...form,
      created_by: user?.id,
    } as any);
    if (error) toast.error("Failed to create CTA");
    else { toast.success("CTA created ✅"); setCreating(false); setForm(defaultCTA); fetchCtas(); }
    setSaving(false);
  };

  const handleUpdate = async () => {
    if (!editingId) return;
    setSaving(true);
    const { error } = await supabase.from("admin_email_ctas").update(form as any).eq("id", editingId);
    if (error) toast.error("Failed to update CTA");
    else { toast.success("CTA updated ✅"); setEditingId(null); setForm(defaultCTA); fetchCtas(); }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("admin_email_ctas").delete().eq("id", id);
    if (error) toast.error("Failed to delete");
    else { toast.success("CTA deleted"); fetchCtas(); }
  };

  const toggleLock = async (cta: EmailCTA) => {
    await supabase.from("admin_email_ctas").update({ locked: !cta.locked } as any).eq("id", cta.id);
    fetchCtas();
  };

  const startEdit = (cta: EmailCTA) => {
    if (cta.locked) { toast.error("Unlock this CTA first"); return; }
    setEditingId(cta.id);
    setForm({ name: cta.name, cta_type: cta.cta_type, button_text: cta.button_text, button_url: cta.button_url, button_color: cta.button_color, button_text_color: cta.button_text_color, button_border_radius: cta.button_border_radius, headline: cta.headline, subtitle: cta.subtitle, background_color: cta.background_color, locked: cta.locked, sort_order: cta.sort_order });
    setCreating(false);
  };

  const generateHTML = (cta: Partial<typeof form>) => {
    const isBlock = cta.cta_type === "block";
    const safeUrl = sanitizeUrl(cta.button_url);
    const safeText = escapeHtml(cta.button_text);
    const safeHeadline = escapeHtml(cta.headline);
    const safeSubtitle = escapeHtml(cta.subtitle);
    const btnStyle = `display:inline-block;padding:14px 32px;background-color:${escapeHtml(cta.button_color)};color:${escapeHtml(cta.button_text_color)};text-decoration:none;font-weight:600;font-size:16px;border-radius:${escapeHtml(cta.button_border_radius)};font-family:'DM Sans',Arial,sans-serif;`;
    if (!isBlock) {
      return `<a href="${safeUrl}" style="${btnStyle}" target="_blank">${safeText}</a>`;
    }
    return `<div style="background-color:${escapeHtml(cta.background_color)};padding:40px 30px;text-align:center;border-radius:12px;font-family:'DM Sans',Arial,sans-serif;">
  ${cta.headline ? `<h2 style="font-size:22px;font-weight:700;color:#1a1a2e;margin:0 0 8px;">${safeHeadline}</h2>` : ""}
  ${cta.subtitle ? `<p style="font-size:14px;color:#6b7280;margin:0 0 24px;">${safeSubtitle}</p>` : ""}
  <a href="${safeUrl}" style="${btnStyle}" target="_blank">${safeText}</a>
</div>`;
  };


  const copyHTML = (cta: EmailCTA) => {
    navigator.clipboard.writeText(generateHTML(cta));
    toast.success("HTML copied to clipboard 📋");
  };

  const formFields = (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Name (internal)</label>
          <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring" placeholder="e.g. Trial CTA Blue" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Type</label>
          <select value={form.cta_type} onChange={e => setForm(f => ({ ...f, cta_type: e.target.value as any }))} className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="button">Button Only</option>
            <option value="block">Landing Block (Headline + Subtitle + Button)</option>
          </select>
        </div>
      </div>
      {form.cta_type === "block" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Headline</label>
            <input value={form.headline} onChange={e => setForm(f => ({ ...f, headline: e.target.value }))} className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring" placeholder="e.g. Ready to start trading?" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Subtitle</label>
            <input value={form.subtitle} onChange={e => setForm(f => ({ ...f, subtitle: e.target.value }))} className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring" placeholder="e.g. Join thousands of traders today" />
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Button Text</label>
          <input value={form.button_text} onChange={e => setForm(f => ({ ...f, button_text: e.target.value }))} className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Button URL</label>
          <input value={form.button_url} onChange={e => setForm(f => ({ ...f, button_url: e.target.value }))} className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Button Color</label>
          <div className="flex items-center gap-2">
            <input type="color" value={form.button_color} onChange={e => setForm(f => ({ ...f, button_color: e.target.value }))} className="w-8 h-8 rounded border-0 cursor-pointer" />
            <input value={form.button_color} onChange={e => setForm(f => ({ ...f, button_color: e.target.value }))} className="flex-1 h-9 rounded-lg border border-border bg-background px-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Text Color</label>
          <div className="flex items-center gap-2">
            <input type="color" value={form.button_text_color} onChange={e => setForm(f => ({ ...f, button_text_color: e.target.value }))} className="w-8 h-8 rounded border-0 cursor-pointer" />
            <input value={form.button_text_color} onChange={e => setForm(f => ({ ...f, button_text_color: e.target.value }))} className="flex-1 h-9 rounded-lg border border-border bg-background px-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Border Radius</label>
          <select value={form.button_border_radius} onChange={e => setForm(f => ({ ...f, button_border_radius: e.target.value }))} className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="0px">Square</option>
            <option value="4px">Slight</option>
            <option value="8px">Rounded</option>
            <option value="20px">Pill</option>
            <option value="50px">Full Pill</option>
          </select>
        </div>
        {form.cta_type === "block" && (
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Block Background</label>
            <div className="flex items-center gap-2">
              <input type="color" value={form.background_color} onChange={e => setForm(f => ({ ...f, background_color: e.target.value }))} className="w-8 h-8 rounded border-0 cursor-pointer" />
              <input value={form.background_color} onChange={e => setForm(f => ({ ...f, background_color: e.target.value }))} className="flex-1 h-9 rounded-lg border border-border bg-background px-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
          </div>
        )}
      </div>

      {/* Live Preview */}
      <div>
        <p className="text-xs text-muted-foreground mb-2">Live Preview:</p>
        <div className="border border-border rounded-xl overflow-hidden bg-white p-6 flex items-center justify-center">
          <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(generateHTML(form), { FORCE_BODY: true }) }} />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button onClick={editingId ? handleUpdate : handleCreate} disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center gap-1.5">
          <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : editingId ? "Update CTA" : "Create CTA"}
        </button>
        <button onClick={() => { setCreating(false); setEditingId(null); setForm(defaultCTA); }} className="px-4 py-2 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground transition-colors">
          Cancel
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-foreground">📩 Email CTA Library</h3>
          <p className="text-sm text-muted-foreground">Create reusable CTA buttons & blocks to paste into your emails</p>
        </div>
        {!creating && !editingId && (
          <button onClick={() => { setCreating(true); setForm(defaultCTA); }} className="px-4 py-2 rounded-xl bg-primary/10 text-primary text-sm font-medium hover:bg-primary/20 transition-colors flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> New CTA
          </button>
        )}
      </div>

      {(creating || editingId) && (
        <div className="border border-border rounded-xl p-5 bg-card/50">
          <h4 className="text-sm font-semibold text-foreground mb-4">{editingId ? "✏️ Edit CTA" : "➕ New CTA"}</h4>
          {formFields}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground text-center py-8">Loading...</p>
      ) : ctas.length === 0 && !creating ? (
        <div className="text-center py-12 text-muted-foreground">
          <p className="text-sm">No CTAs yet. Create your first one!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ctas.map(cta => (
            <div key={cta.id} className={cn("border border-border rounded-xl p-4 bg-card/50 transition-all", cta.locked && "opacity-80")}>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h4 className="text-sm font-semibold text-foreground">{cta.name || "Untitled"}</h4>
                  <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", cta.cta_type === "button" ? "bg-primary/10 text-primary" : "bg-amber-500/10 text-amber-500")}>
                    {cta.cta_type === "button" ? "Button" : "Landing Block"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => toggleLock(cta)} className="p-1.5 rounded-lg hover:bg-muted transition-colors" title={cta.locked ? "Unlock" : "Lock"}>
                    {cta.locked ? <Lock className="w-3.5 h-3.5 text-amber-500" /> : <Unlock className="w-3.5 h-3.5 text-muted-foreground" />}
                  </button>
                  <button onClick={() => setPreviewId(previewId === cta.id ? null : cta.id)} className="p-1.5 rounded-lg hover:bg-muted transition-colors" title="Preview">
                    <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                  </button>
                  <button onClick={() => copyHTML(cta)} className="p-1.5 rounded-lg hover:bg-primary/10 text-primary transition-colors" title="Copy HTML">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => startEdit(cta)} className="p-1.5 rounded-lg hover:bg-amber-500/10 text-amber-500 transition-colors" title="Edit">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteConfirm.requestDelete(cta.id)} disabled={cta.locked} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive transition-colors disabled:opacity-30" title="Delete">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {previewId === cta.id && (
                <div className="border border-border rounded-lg overflow-hidden bg-white p-4 mt-2">
                  <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(generateHTML(cta), { FORCE_BODY: true }) }} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <DeleteConfirmDialog open={deleteConfirm.isOpen} onOpenChange={(open) => { if (!open) deleteConfirm.cancelDelete(); }} onConfirm={() => deleteConfirm.confirmDelete(handleDelete)} />
    </div>
  );
};

export default EmailCTALibrary;
