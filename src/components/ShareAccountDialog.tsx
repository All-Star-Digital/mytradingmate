import { useState, useEffect } from "react";
import { Share2, X, Users, Eye, Pencil, Trash2, Mail, Check, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface AccountShare {
  id: string;
  shared_with_email: string;
  shared_with_user_id: string | null;
  permission: "view" | "edit";
  status: "pending" | "accepted" | "declined";
  created_at: string;
}

interface ShareAccountDialogProps {
  accountId: string;
  accountName: string;
  open: boolean;
  onClose: () => void;
}

const ShareAccountDialog = ({ accountId, accountName, open, onClose }: ShareAccountDialogProps) => {
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<"view" | "edit">("view");
  const [shares, setShares] = useState<AccountShare[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && accountId) fetchShares();
  }, [open, accountId]);

  const fetchShares = async () => {
    const { data } = await supabase
      .from("account_shares")
      .select("*")
      .eq("account_id", accountId)
      .order("created_at", { ascending: false });
    if (data) setShares(data as unknown as AccountShare[]);
  };

  const handleShare = async () => {
    if (!user || !email.trim()) return;
    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedEmail === user.email?.toLowerCase()) {
      toast.error("You can't share with yourself");
      return;
    }
    if (shares.find(s => s.shared_with_email === trimmedEmail)) {
      toast.error("Already shared with this user");
      return;
    }

    setLoading(true);

    // Look up user by email
    const { data: profileData } = await supabase
      .from("profiles")
      .select("user_id")
      .limit(100);

    // We need to find the user by email - check auth metadata
    // Since we can't query auth.users directly, we insert with email and resolve later
    let sharedUserId: string | null = null;

    // Try to find user via a simple approach - query all profiles isn't ideal
    // We'll store the email and the edge function / trigger can resolve it
    const { data: authCheck } = await supabase.rpc("find_user_by_email" as any, { lookup_email: trimmedEmail });
    if (authCheck) {
      sharedUserId = authCheck as unknown as string;
    }

    const { error } = await supabase
      .from("account_shares")
      .insert({
        account_id: accountId,
        owner_id: user.id,
        shared_with_email: trimmedEmail,
        shared_with_user_id: sharedUserId,
        permission,
        status: sharedUserId ? "pending" : "pending",
      } as any);

    if (error) {
      toast.error("Failed to share account");
      console.error(error);
    } else {
      toast.success(`Shared with ${trimmedEmail} (${permission})`);
      setEmail("");
      fetchShares();
    }
    setLoading(false);
  };

  const handleRemoveShare = async (shareId: string) => {
    await supabase.from("account_shares").delete().eq("id", shareId);
    setShares(prev => prev.filter(s => s.id !== shareId));
    toast.success("Share removed");
  };

  const handleUpdatePermission = async (shareId: string, newPerm: "view" | "edit") => {
    await supabase.from("account_shares").update({ permission: newPerm } as any).eq("id", shareId);
    setShares(prev => prev.map(s => s.id === shareId ? { ...s, permission: newPerm } : s));
    toast.success(`Permission updated to ${newPerm}`);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md mx-4 overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-foreground text-sm">Share Account</h3>
          </div>
          <button onClick={onClose} className="p-1 text-muted-foreground hover:text-foreground rounded-lg transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <p className="text-xs text-muted-foreground">
            Share <span className="font-medium text-foreground">{accountName}</span> with another user by email.
          </p>

          {/* Email input */}
          <div className="space-y-2">
            <label className="text-xs text-muted-foreground block">User's Email</label>
            <div className="flex gap-2">
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleShare()}
                placeholder="trader@example.com"
                className="flex-1 bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
          </div>

          {/* Permission selector */}
          <div className="space-y-2">
            <label className="text-xs text-muted-foreground block">Permission</label>
            <div className="flex gap-2">
              <button
                onClick={() => setPermission("view")}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all border ${
                  permission === "view"
                    ? "bg-primary/10 border-primary/30 text-primary"
                    : "bg-muted border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                <Eye className="w-3.5 h-3.5" /> View Only
              </button>
              <button
                onClick={() => setPermission("edit")}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all border ${
                  permission === "edit"
                    ? "bg-primary/10 border-primary/30 text-primary"
                    : "bg-muted border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                <Pencil className="w-3.5 h-3.5" /> Joint Editor
              </button>
            </div>
          </div>

          {/* Share button */}
          <button
            onClick={handleShare}
            disabled={loading || !email.trim()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <Mail className="w-4 h-4" />
            {loading ? "Sharing..." : "Share Account"}
          </button>

          {/* Existing shares */}
          {shares.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-border">
              <div className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Shared With</span>
              </div>
              {shares.map(share => (
                <div key={share.id} className="flex items-center justify-between bg-muted/50 rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{share.shared_with_email}</p>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                          share.permission === "edit"
                            ? "bg-primary/10 text-primary"
                            : "bg-muted text-muted-foreground border border-border"
                        }`}>
                          {share.permission === "edit" ? "Editor" : "Viewer"}
                        </span>
                        <span className={`flex items-center gap-0.5 text-[10px] ${
                          share.status === "accepted" ? "text-profit" : share.status === "declined" ? "text-loss" : "text-muted-foreground"
                        }`}>
                          {share.status === "accepted" ? <Check className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                          {share.status}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleUpdatePermission(share.id, share.permission === "view" ? "edit" : "view")}
                      className="p-1 text-muted-foreground hover:text-primary rounded transition-colors"
                      title="Toggle permission"
                    >
                      {share.permission === "view" ? <Pencil className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </button>
                    <button
                      onClick={() => handleRemoveShare(share.id)}
                      className="p-1 text-muted-foreground hover:text-loss rounded transition-colors"
                      title="Remove share"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShareAccountDialog;
