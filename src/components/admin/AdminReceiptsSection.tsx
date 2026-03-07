import React, { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Search, Upload, FileText, Eye, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface ReceiptFile {
  name: string;
  path: string;
  expenseName: string;
  expenseId: string;
  category: string;
  source: "Budget" | "Dev" | "Marketing" | "Standalone";
  createdAt: string;
}

const AdminReceiptsSection: React.FC = () => {
  const { user } = useAuth();
  const [files, setFiles] = useState<ReceiptFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterSource, setFilterSource] = useState("all");
  const [uploading, setUploading] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { fetchFiles(); }, []);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      // Fetch all three expense tables in parallel
      const [expRes, devRes, mktRes] = await Promise.all([
        supabase.from("admin_expenses").select("id, name, category, document_urls, created_at"),
        supabase.from("admin_dev_expenses").select("id, name, category, receipt_url, created_at"),
        supabase.from("admin_marketing_expenses").select("id, name, category, receipt_url, created_at"),
      ]);

      const allFiles: ReceiptFile[] = [];

      // Budget expenses (document_urls is an array)
      (expRes.data || []).forEach(exp => {
        const urls = Array.isArray(exp.document_urls) ? exp.document_urls : [];
        (urls as string[]).forEach((url, i) => {
          const fileName = url.split("/").pop() || `Document ${i + 1}`;
          allFiles.push({
            name: fileName,
            path: url,
            expenseName: exp.name,
            expenseId: exp.id,
            category: exp.category,
            source: "Budget",
            createdAt: exp.created_at,
          });
        });
      });

      // Dev expenses (receipt_url is a single string — may also have additional files in storage)
      (devRes.data || []).forEach(exp => {
        if (exp.receipt_url) {
          const fileName = exp.receipt_url.split("/").pop() || "Receipt";
          allFiles.push({
            name: fileName,
            path: exp.receipt_url,
            expenseName: exp.name,
            expenseId: exp.id,
            category: exp.category,
            source: "Dev",
            createdAt: exp.created_at,
          });
        }
      });

      // Also scan Dev expense storage folders for files not tracked in receipt_url
      const devExpenseIds = (devRes.data || []).map(e => e.id);
      for (const expId of devExpenseIds) {
        const { data: folderFiles } = await supabase.storage
          .from("admin-receipts")
          .list(expId, { limit: 50, sortBy: { column: "created_at", order: "desc" } });
        if (folderFiles) {
          const devExp = (devRes.data || []).find(e => e.id === expId);
          const trackedPath = devExp?.receipt_url || "";
          folderFiles.forEach(f => {
            if (!f.id) return;
            const path = `${expId}/${f.name}`;
            // Skip if already tracked via receipt_url
            if (path === trackedPath) return;
            allFiles.push({
              name: f.name,
              path,
              expenseName: devExp?.name || "Dev Expense",
              expenseId: expId,
              category: devExp?.category || "Dev",
              source: "Dev",
              createdAt: f.created_at || devExp?.created_at || "",
            });
          });
        }
      }

      // Marketing expenses (receipt_url is a single string)
      (mktRes.data || []).forEach(exp => {
        if (exp.receipt_url) {
          const fileName = exp.receipt_url.split("/").pop() || "Receipt";
          allFiles.push({
            name: fileName,
            path: exp.receipt_url,
            expenseName: exp.name,
            expenseId: exp.id,
            category: exp.category,
            source: "Marketing",
            createdAt: exp.created_at,
          });
        }
      });

      // Also list standalone uploads
      const { data: standaloneFiles } = await supabase.storage
        .from("admin-receipts")
        .list("standalone", { limit: 200, sortBy: { column: "created_at", order: "desc" } });
      if (standaloneFiles) {
        standaloneFiles.forEach(f => {
          if (!f.id) return;
          allFiles.push({
            name: f.name,
            path: `standalone/${f.name}`,
            expenseName: "Standalone Upload",
            expenseId: "",
            category: "Standalone",
            source: "Standalone",
            createdAt: f.created_at || "",
          });
        });
      }

      // Sort by date descending
      allFiles.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setFiles(allFiles);
    } catch (err) {
      console.error("Error fetching receipts:", err);
    }
    setLoading(false);
  };

  const handleUpload = async () => {
    if (uploadFiles.length === 0 || !user) return;
    setUploading(true);
    try {
      for (const file of uploadFiles) {
        const path = `standalone/${Date.now()}_${file.name}`;
        const { error } = await supabase.storage.from("admin-receipts").upload(path, file);
        if (error) { toast.error(`Failed: ${file.name}`); continue; }
      }
      toast.success(`${uploadFiles.length} file(s) uploaded`);
      setUploadFiles([]);
      fetchFiles();
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    }
    setUploading(false);
  };

  const viewFile = async (path: string) => {
    const { data } = await supabase.storage.from("admin-receipts").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
    else toast.error("Could not load file");
  };

  const deleteFile = async (path: string) => {
    const { error } = await supabase.storage.from("admin-receipts").remove([path]);
    if (error) { toast.error("Delete failed"); return; }
    toast.success("File deleted");
    fetchFiles();
  };

  const categories = ["all", ...new Set(files.map(f => f.category).filter(Boolean))];
  const sources = ["all", ...new Set(files.map(f => f.source))];

  const filtered = files.filter(f => {
    const matchesSearch = !search ||
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.expenseName.toLowerCase().includes(search.toLowerCase()) ||
      f.category.toLowerCase().includes(search.toLowerCase());
    const matchesCat = filterCategory === "all" || f.category === filterCategory;
    const matchesSource = filterSource === "all" || f.source === filterSource;
    return matchesSearch && matchesCat && matchesSource;
  });

  if (loading) return <div className="text-center py-8 text-muted-foreground">Loading receipts…</div>;

  return (
    <div className="space-y-4">
      {/* Upload area */}
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
          <Upload className="w-4 h-4 text-primary" /> Upload Documents
        </h3>
        <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" multiple className="hidden"
          onChange={e => {
            if (e.target.files) setUploadFiles(prev => [...prev, ...Array.from(e.target.files!)]);
            e.target.value = "";
          }} />
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => fileInputRef.current?.click()}>
            <Upload className="w-3.5 h-3.5" /> Choose Files
          </Button>
          {uploadFiles.map((f, i) => (
            <span key={i} className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] bg-muted text-foreground border border-border">
              <FileText className="w-3 h-3" /> {f.name}
              <button onClick={() => setUploadFiles(prev => prev.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive">
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {uploadFiles.length > 0 && (
            <Button size="sm" className="gap-1.5 text-xs" onClick={handleUpload} disabled={uploading}>
              {uploading ? "Uploading…" : `Upload ${uploadFiles.length} file(s)`}
            </Button>
          )}
        </div>
      </div>

      {/* Search & filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search receipts & invoices…"
            className="w-full pl-9 pr-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground placeholder:text-muted-foreground" />
        </div>
        <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)}
          className="px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
          {categories.map(c => <option key={c} value={c}>{c === "all" ? "All Categories" : c}</option>)}
        </select>
        <select value={filterSource} onChange={e => setFilterSource(e.target.value)}
          className="px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
          {sources.map(s => <option key={s} value={s}>{s === "all" ? "All Sources" : s}</option>)}
        </select>
      </div>

      {/* File list */}
      <div className="bg-card border border-border rounded-xl p-4">
        <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" /> All Documents ({filtered.length})
        </h3>
        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No documents found</p>
        ) : (
          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {filtered.map((f, i) => (
              <div key={`${f.path}-${i}`} className="flex items-center gap-3 p-3 rounded-lg border border-border hover:border-primary/30 transition-colors">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{f.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    <span className="text-primary">{f.expenseName}</span>
                    {" · "}{f.category}
                    {" · "}<span className={cn(
                      "px-1.5 py-0.5 rounded-full text-[10px] border",
                      f.source === "Budget" ? "border-green-500/30 text-green-400" :
                      f.source === "Dev" ? "border-blue-500/30 text-blue-400" :
                      f.source === "Marketing" ? "border-purple-500/30 text-purple-400" :
                      "border-border text-muted-foreground"
                    )}>{f.source}</span>
                    {f.createdAt && <> · {format(new Date(f.createdAt), "dd MMM yyyy")}</>}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => viewFile(f.path)} title="View"
                    className="p-1.5 rounded-lg hover:bg-primary/20 text-primary transition-colors">
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  {f.source === "Standalone" && (
                    <button onClick={() => deleteFile(f.path)} title="Delete"
                      className="p-1.5 rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminReceiptsSection;
