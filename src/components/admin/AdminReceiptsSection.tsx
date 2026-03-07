import React, { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Search, Upload, FileText, Eye, Trash2, X, Download, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface ReceiptFile {
  name: string;
  path: string;
  created_at: string;
  size: number;
  expenseName?: string;
  expenseId?: string;
  category?: string;
}

const AdminReceiptsSection: React.FC = () => {
  const { user } = useAuth();
  const [files, setFiles] = useState<ReceiptFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [uploading, setUploading] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { fetchFiles(); }, []);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      // Get all files from admin-receipts bucket
      const { data: storageFiles, error } = await supabase.storage
        .from("admin-receipts")
        .list("budget", { limit: 500, sortBy: { column: "created_at", order: "desc" } });

      // Get expense data for mapping
      const { data: expenses } = await supabase.from("admin_expenses").select("id, name, category, document_urls");

      const expenseMap = new Map<string, { name: string; category: string; id: string }>();
      (expenses || []).forEach(exp => {
        const urls = Array.isArray(exp.document_urls) ? exp.document_urls : [];
        (urls as string[]).forEach(url => {
          expenseMap.set(url, { name: exp.name, category: exp.category, id: exp.id });
        });
      });

      // List files recursively from sub-folders
      const allFiles: ReceiptFile[] = [];
      if (storageFiles) {
        for (const folder of storageFiles) {
          if (folder.id) continue; // skip files at root level
          const { data: subFiles } = await supabase.storage
            .from("admin-receipts")
            .list(`budget/${folder.name}`, { limit: 100, sortBy: { column: "created_at", order: "desc" } });
          if (subFiles) {
            subFiles.forEach(f => {
              if (!f.id) return;
              const fullPath = `budget/${folder.name}/${f.name}`;
              const mapped = expenseMap.get(fullPath);
              allFiles.push({
                name: f.name,
                path: fullPath,
                created_at: f.created_at || "",
                size: (f.metadata as any)?.size || 0,
                expenseName: mapped?.name,
                expenseId: mapped?.id,
                category: mapped?.category,
              });
            });
          }
        }
      }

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
            created_at: f.created_at || "",
            size: (f.metadata as any)?.size || 0,
            category: "Standalone",
          });
        });
      }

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

  const categories = ["all", ...new Set(files.map(f => f.category || "Uncategorized").filter(Boolean))];

  const filtered = files.filter(f => {
    const matchesSearch = !search || f.name.toLowerCase().includes(search.toLowerCase()) || f.expenseName?.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = filterCategory === "all" || (f.category || "Uncategorized") === filterCategory;
    return matchesSearch && matchesCategory;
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

      {/* Search & filter */}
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
              <div key={i} className="flex items-center gap-3 p-3 rounded-lg border border-border hover:border-primary/30 transition-colors">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{f.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {f.expenseName && <span className="text-primary">{f.expenseName} · </span>}
                    {f.category || "Uncategorized"}
                    {f.created_at && <> · {format(new Date(f.created_at), "dd MMM yyyy")}</>}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => viewFile(f.path)} title="View"
                    className="p-1.5 rounded-lg hover:bg-primary/20 text-primary transition-colors">
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteFile(f.path)} title="Delete"
                    className="p-1.5 rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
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
