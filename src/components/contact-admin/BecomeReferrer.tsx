import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Users, Send, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

const BecomeReferrer = () => {
  const { user } = useAuth();
  const [form, setForm] = useState({
    full_name: "", email: "", phone: "",
    location_country: "", location_state: "",
    company: "", website: "", notes: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const update = (key: string, val: string) => setForm(prev => ({ ...prev, [key]: val }));

  const handleSubmit = async () => {
    if (!user || !form.full_name.trim() || !form.email.trim()) return;
    setSubmitting(true);
    try {
      await supabase.from("contact_admin_submissions").insert({
        user_id: user.id,
        category: "become_referrer",
        priority: "normal",
        full_name: form.full_name.trim().slice(0, 100),
        email: form.email.trim().slice(0, 255),
        phone: form.phone.trim().slice(0, 30),
        location_country: form.location_country.trim().slice(0, 100),
        location_state: form.location_state.trim().slice(0, 100),
        company: form.company.trim().slice(0, 200),
        website: form.website.trim().slice(0, 200),
        notes: form.notes.trim().slice(0, 2000),
      } as any);

      // Send email alert
      supabase.functions.invoke("send-submission-alert", {
        body: {
          type: "become_referrer",
          subject: `Referrer Application: ${form.full_name.trim()}`,
          details: { Name: form.full_name.trim(), Email: form.email.trim(), Company: form.company.trim() || "N/A", Location: `${form.location_state.trim()}, ${form.location_country.trim()}` },
        },
      }).catch(() => {});

      toast({ title: "🤝 Application Submitted!", description: "We'll review your referrer application soon." });
      setForm({ full_name: "", email: "", phone: "", location_country: "", location_state: "", company: "", website: "", notes: "" });
    } catch {
      toast({ title: "Error", description: "Failed to submit.", variant: "destructive" });
    }
    setSubmitting(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center">
          <Users className="w-6 h-6 text-emerald-500" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Become a Referrer</h2>
          <p className="text-sm text-muted-foreground">Partner with us and earn rewards</p>
        </div>
      </div>

      <div className="space-y-4 bg-card rounded-xl border border-border p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-foreground mb-1.5 block">Full Name *</label>
            <Input placeholder="John Doe" value={form.full_name} onChange={e => update("full_name", e.target.value)} maxLength={100} />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground mb-1.5 block">Email *</label>
            <Input type="email" placeholder="john@example.com" value={form.email} onChange={e => update("email", e.target.value)} maxLength={255} />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground mb-1.5 block">Phone</label>
            <Input placeholder="+1 234 567 8900" value={form.phone} onChange={e => update("phone", e.target.value)} maxLength={30} />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground mb-1.5 block">Company / Business</label>
            <Input placeholder="Your company name" value={form.company} onChange={e => update("company", e.target.value)} maxLength={200} />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground mb-1.5 block">Country</label>
            <Input placeholder="Country" value={form.location_country} onChange={e => update("location_country", e.target.value)} maxLength={100} />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground mb-1.5 block">State / Region</label>
            <Input placeholder="State or region" value={form.location_state} onChange={e => update("location_state", e.target.value)} maxLength={100} />
          </div>
        </div>
        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Website</label>
          <Input placeholder="https://yourwebsite.com" value={form.website} onChange={e => update("website", e.target.value)} maxLength={200} />
        </div>
        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Additional Notes</label>
          <Textarea placeholder="Tell us about your audience or how you plan to refer users..." value={form.notes} onChange={e => update("notes", e.target.value)} rows={4} maxLength={2000} className="resize-none" />
        </div>

        <Button onClick={handleSubmit} disabled={submitting || !form.full_name.trim() || !form.email.trim()} className="w-full">
          {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
          Submit Application
        </Button>
      </div>
    </div>
  );
};

export default BecomeReferrer;
