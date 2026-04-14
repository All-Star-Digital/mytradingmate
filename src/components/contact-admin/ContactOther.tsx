import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { MessageCircle, Send, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

const ContactOther = () => {
  const { user } = useAuth();
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", notes: "" });
  const [submitting, setSubmitting] = useState(false);

  const update = (key: string, val: string) => setForm(prev => ({ ...prev, [key]: val }));

  const handleSubmit = async () => {
    if (!user || !form.notes.trim() || !form.full_name.trim()) return;
    setSubmitting(true);
    try {
      await supabase.from("contact_admin_submissions").insert({
        user_id: user.id,
        category: "other",
        priority: "normal",
        full_name: form.full_name.trim().slice(0, 100),
        email: form.email.trim().slice(0, 255),
        phone: form.phone.trim().slice(0, 30),
        notes: form.notes.trim().slice(0, 2000),
      } as any);

      // Send email alert
      supabase.functions.invoke("send-submission-alert", {
        body: {
          type: "email_support",
          subject: `Contact: ${form.full_name.trim()}`,
          details: { Name: form.full_name.trim(), Email: form.email.trim(), Phone: form.phone.trim() || "N/A", Message: form.notes.trim().slice(0, 500) },
        },
      }).catch(() => {});

      toast({ title: "✉️ Message Sent!", description: "We'll get back to you soon." });
      setForm({ full_name: "", email: "", phone: "", notes: "" });
    } catch {
      toast({ title: "Error", description: "Failed to submit.", variant: "destructive" });
    }
    setSubmitting(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
          <MessageCircle className="w-6 h-6 text-primary" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Other Enquiry</h2>
          <p className="text-sm text-muted-foreground">Get in touch with the admin team</p>
        </div>
      </div>

      <div className="space-y-4 bg-card rounded-xl border border-border p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-foreground mb-1.5 block">Full Name *</label>
            <Input placeholder="Your full name" value={form.full_name} onChange={e => update("full_name", e.target.value)} maxLength={100} />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground mb-1.5 block">Email</label>
            <Input type="email" placeholder="your@email.com" value={form.email} onChange={e => update("email", e.target.value)} maxLength={255} />
          </div>
        </div>
        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Phone</label>
          <Input placeholder="+1 234 567 8900" value={form.phone} onChange={e => update("phone", e.target.value)} maxLength={30} />
        </div>
        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Your Message *</label>
          <Textarea placeholder="How can we help you?" value={form.notes} onChange={e => update("notes", e.target.value)} rows={6} maxLength={2000} className="resize-none" />
          <p className="text-xs text-muted-foreground mt-1">{form.notes.length}/2000</p>
        </div>

        <Button onClick={handleSubmit} disabled={submitting || !form.notes.trim() || !form.full_name.trim()} className="w-full">
          {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
          Send Message
        </Button>
      </div>
    </div>
  );
};

export default ContactOther;
