import { useState, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { AlertTriangle, Paperclip, X, Send, Loader2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const SomethingNotWorking = () => {
  const { user } = useAuth();
  const [subject, setSubject] = useState("");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files).filter(f => f.size <= 5 * 1024 * 1024);
      setFiles(prev => [...prev, ...newFiles].slice(0, 5));
    }
  };

  const removeFile = (idx: number) => setFiles(prev => prev.filter((_, i) => i !== idx));

  const handleSubmit = async () => {
    if (!user || !notes.trim()) return;
    setSubmitting(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const ext = file.name.split(".").pop();
        const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const { error } = await supabase.storage.from("contact-screenshots").upload(path, file);
        if (!error) uploadedUrls.push(path);
      }

      await supabase.from("contact_admin_submissions").insert({
        user_id: user.id,
        category: "bug_report",
        priority: "high",
        subject: subject.trim().slice(0, 200),
        notes: notes.trim().slice(0, 2000),
        attachment_urls: uploadedUrls,
      } as any);

      // Send email alert to alerts@kaleidsoftware.com
      supabase.functions.invoke("send-submission-alert", {
        body: {
          type: "bug_report",
          subject: subject.trim().slice(0, 200) || "Bug Report",
          details: { Notes: notes.trim().slice(0, 500), Priority: "HIGH", Attachments: `${uploadedUrls.length} file(s)` },
        },
      }).catch(() => {});

      // Notify all admins in-app
      const { data: adminRoles } = await supabase.from("user_roles").select("user_id").eq("role", "admin");
      if (adminRoles) {
        for (const ar of adminRoles) {
          await supabase.from("notifications").insert({
            user_id: ar.user_id,
            title: "🚨 HIGH PRIORITY Bug Report",
            message: `${subject.trim() || "No subject"}: ${notes.trim().slice(0, 150)}`,
          });
        }
      }

      toast({ title: "🚨 Report Submitted", description: "Admin has been alerted. We'll look into this ASAP!" });
      setSubject("");
      setNotes("");
      setFiles([]);
    } catch {
      toast({ title: "Error", description: "Failed to submit. Please try again.", variant: "destructive" });
    }
    setSubmitting(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-destructive/10 flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 text-destructive" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Something Isn't Working</h2>
          <p className="text-sm text-muted-foreground">High priority — Admin will be alerted immediately</p>
        </div>
      </div>

      <div className="space-y-4 bg-card rounded-xl border border-border p-6">
        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Subject</label>
          <Input
            placeholder="Brief description of the issue..."
            value={subject}
            onChange={e => setSubject(e.target.value)}
            maxLength={200}
          />
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Describe the Issue *</label>
          <Textarea
            placeholder="What happened? What were you trying to do? Any error messages?"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            rows={6}
            maxLength={2000}
            className="resize-none"
          />
          <p className="text-xs text-muted-foreground mt-1">{notes.length}/2000</p>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Screenshots (optional)</label>
          <div className="flex flex-wrap gap-2 mb-2">
            {files.map((f, i) => (
              <div key={i} className="flex items-center gap-1.5 bg-muted rounded-lg px-3 py-1.5 text-xs">
                <Paperclip className="w-3 h-3" />
                <span className="max-w-[120px] truncate">{f.name}</span>
                <button onClick={() => removeFile(i)} className="text-muted-foreground hover:text-destructive">
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFileChange} />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={files.length >= 5}>
            <Paperclip className="w-3.5 h-3.5 mr-1.5" />
            Attach Screenshot {files.length > 0 && `(${files.length}/5)`}
          </Button>
        </div>

        <Button onClick={handleSubmit} disabled={submitting || !notes.trim()} className="w-full bg-destructive hover:bg-destructive/90 text-destructive-foreground">
          {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
          Submit Bug Report
        </Button>
      </div>
    </div>
  );
};

export default SomethingNotWorking;
