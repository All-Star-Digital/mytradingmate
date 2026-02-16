import { useState, useEffect } from "react";
import { Users, Check, X, Eye, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface PendingShare {
  id: string;
  account_id: string;
  owner_id: string;
  shared_with_email: string;
  permission: "view" | "edit";
  status: string;
  account_name?: string;
  owner_email?: string;
}

interface SharedAccountsBannerProps {
  onAccepted?: () => void;
}

const SharedAccountsBanner = ({ onAccepted }: SharedAccountsBannerProps) => {
  const { user } = useAuth();
  const [pendingShares, setPendingShares] = useState<PendingShare[]>([]);

  useEffect(() => {
    if (!user) return;
    fetchPending();
  }, [user]);

  const fetchPending = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("account_shares")
      .select("*")
      .eq("shared_with_user_id", user.id)
      .eq("status", "pending");

    if (data && data.length > 0) {
      // Fetch account names
      const accountIds = [...new Set((data as any[]).map(d => d.account_id))];
      const { data: accounts } = await supabase
        .from("trading_accounts")
        .select("id, name")
        .in("id", accountIds);

      const mapped = (data as any[]).map(s => ({
        ...s,
        account_name: accounts?.find((a: any) => a.id === s.account_id)?.name || "Unknown",
      }));
      setPendingShares(mapped);
    }
  };

  const handleRespond = async (shareId: string, accept: boolean) => {
    await supabase.from("account_shares").update({ status: accept ? "accepted" : "declined" } as any).eq("id", shareId);
    setPendingShares(prev => prev.filter(s => s.id !== shareId));
    toast.success(accept ? "Account share accepted! You can now see this account." : "Share declined.");
    if (accept) onAccepted?.();
  };

  if (pendingShares.length === 0) return null;

  return (
    <div className="space-y-2">
      {pendingShares.map(share => (
        <div key={share.id} className="bg-primary/5 border border-primary/20 rounded-lg px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-primary shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                Account shared with you: <span className="text-primary">{share.account_name}</span>
              </p>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                {share.permission === "edit" ? <Pencil className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                {share.permission === "edit" ? "Joint Editor" : "View Only"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => handleRespond(share.id, true)}
              className="flex items-center gap-1 px-3 py-1.5 bg-profit/10 text-profit border border-profit/20 rounded-lg text-xs font-medium hover:bg-profit/20 transition-colors"
            >
              <Check className="w-3 h-3" /> Accept
            </button>
            <button
              onClick={() => handleRespond(share.id, false)}
              className="flex items-center gap-1 px-3 py-1.5 bg-loss/10 text-loss border border-loss/20 rounded-lg text-xs font-medium hover:bg-loss/20 transition-colors"
            >
              <X className="w-3 h-3" /> Decline
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default SharedAccountsBanner;
