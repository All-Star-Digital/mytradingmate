import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { Ban, CheckCircle, UserPlus, Megaphone, Plus, X, Trash2, CalendarIcon } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { TIER_LABELS, type SubscriptionTier } from "@/lib/tierConfig";

interface UserInfo {
  id: string;
  email: string;
  displayName: string;
}

interface Campaign {
  id: string;
  name: string;
  icon: string;
}

interface Suspension {
  id: string;
  user_id: string;
  reason: string;
  is_active: boolean;
  suspension_type: string;
  created_at: string;
}

interface CampaignAssignment {
  id: string;
  user_id: string;
  campaign_id: string;
  source: string;
}

interface ManualUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  reason: string;
  invited: boolean;
  created_at: string;
}

interface SavedReason {
  id: string;
  reason: string;
}

export function UserSuspendButton({ userId, userName }: { userId: string; userName: string }) {
  const { user } = useAuth();
  const [isSuspended, setIsSuspended] = useState(false);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  useEffect(() => {
    checkSuspension();
  }, [userId]);

  const checkSuspension = async () => {
    const { data } = await supabase
      .from("user_suspensions" as any)
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true)
      .maybeSingle();
    setIsSuspended(!!data);
    setLoading(false);
  };

  const toggleSuspend = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    setActing(true);

    if (isSuspended) {
      // Lift suspension
      await (supabase.from("user_suspensions" as any) as any)
        .update({ is_active: false, lifted_at: new Date().toISOString() })
        .eq("user_id", userId)
        .eq("is_active", true);
      setIsSuspended(false);
      toast.success(`Access restored for ${userName}`);
    } else {
      // Suspend
      await (supabase.from("user_suspensions" as any) as any)
        .insert({
          user_id: userId,
          suspended_by: user.id,
          reason: "Manual admin suspension",
          suspension_type: "manual",
          is_active: true,
        });
      setIsSuspended(true);
      toast.success(`${userName} has been suspended`);
    }
    setActing(false);
  };

  if (loading) return null;

  return (
    <Button
      size="sm"
      variant={isSuspended ? "outline" : "destructive"}
      onClick={toggleSuspend}
      disabled={acting}
      className={cn("text-xs h-7 gap-1", isSuspended && "border-profit/30 text-profit hover:bg-profit/10")}
    >
      {isSuspended ? (
        <>
          <CheckCircle className="w-3 h-3" /> Restore
        </>
      ) : (
        <>
          <Ban className="w-3 h-3" /> Suspend
        </>
      )}
    </Button>
  );
}

export function UserCampaignBadges({ userId }: { userId: string }) {
  const [assignments, setAssignments] = useState<(CampaignAssignment & { campaign_name?: string; campaign_icon?: string })[]>([]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("user_campaign_assignments" as any)
        .select("*, admin_campaigns(name, icon)")
        .eq("user_id", userId) as any;
      if (data) {
        setAssignments(data.map((d: any) => ({
          ...d,
          campaign_name: d.admin_campaigns?.name || "Unknown",
          campaign_icon: d.admin_campaigns?.icon || "📧",
        })));
      }
    })();
  }, [userId]);

  if (assignments.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1 mt-1">
      {assignments.map((a) => (
        <Badge key={a.id} variant="outline" className="text-[9px] gap-1 py-0 border-primary/20 text-primary">
          <span>{a.campaign_icon}</span> {a.campaign_name}
          <span className="text-muted-foreground ml-0.5">({a.source})</span>
        </Badge>
      ))}
    </div>
  );
}

export function AssignCampaignButton({ userId, userName }: { userId: string; userName: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedCampaign, setSelectedCampaign] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    (async () => {
      const { data } = await supabase
        .from("admin_campaigns")
        .select("id, name, icon")
        .order("name");
      setCampaigns((data as Campaign[]) || []);
    })();
  }, [open]);

  const assign = async () => {
    if (!selectedCampaign || !user) return;
    setSaving(true);
    const { error } = await (supabase.from("user_campaign_assignments" as any) as any)
      .insert({
        user_id: userId,
        campaign_id: selectedCampaign,
        assigned_by: user.id,
        source: "manual",
      });
    if (error?.code === "23505") {
      toast.error("Campaign already assigned to this user");
    } else if (error) {
      toast.error("Failed to assign campaign");
    } else {
      toast.success("Campaign assigned");
    }
    setSaving(false);
    setOpen(false);
    setSelectedCampaign("");
  };

  return (
    <>
      <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setOpen(true); }} className="text-xs h-7 gap-1 text-muted-foreground hover:text-primary">
        <Megaphone className="w-3 h-3" /> Campaign
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="text-sm">Assign Campaign to {userName}</DialogTitle>
          </DialogHeader>
          <Select value={selectedCampaign} onValueChange={setSelectedCampaign}>
            <SelectTrigger className="text-sm">
              <SelectValue placeholder="Select campaign..." />
            </SelectTrigger>
            <SelectContent>
              {campaigns.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button size="sm" onClick={assign} disabled={!selectedCampaign || saving}>
              Assign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AddUserDialog({ onAdded }: { onAdded?: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [trialEndDate, setTrialEndDate] = useState<Date | undefined>(undefined);
  const [assignedTier, setAssignedTier] = useState<string>("");
  const [savedReasons, setSavedReasons] = useState<SavedReason[]>([]);
  const [newReason, setNewReason] = useState("");
  const [showNewReason, setShowNewReason] = useState(false);
  const [saving, setSaving] = useState(false);
  const [manageReasonsOpen, setManageReasonsOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetchReasons();
  }, [open]);

  const fetchReasons = async () => {
    const { data } = await supabase
      .from("admin_add_user_reasons" as any)
      .select("*")
      .order("reason") as any;
    setSavedReasons(data || []);
  };

  const addReason = async () => {
    if (!newReason.trim() || !user) return;
    const { error } = await (supabase.from("admin_add_user_reasons" as any) as any)
      .insert({ reason: newReason.trim(), created_by: user.id });
    if (error?.code === "23505") {
      toast.error("Reason already exists");
    } else if (!error) {
      toast.success("Reason saved");
      setReason(newReason.trim());
      setNewReason("");
      setShowNewReason(false);
      fetchReasons();
    }
  };

  const deleteReason = async (id: string) => {
    await (supabase.from("admin_add_user_reasons" as any) as any).delete().eq("id", id);
    fetchReasons();
    toast.success("Reason deleted");
  };

  const submit = async () => {
    if (!email.trim() || !user) return;
    setSaving(true);
    const { error } = await (supabase.from("admin_manual_users" as any) as any)
      .insert({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        reason: reason,
        trial_end_date: trialEndDate ? format(trialEndDate, "yyyy-MM-dd") : null,
        assigned_tier: assignedTier || null,
        added_by: user.id,
      });
    if (error?.code === "23505") {
      toast.error("User with this email already exists");
    } else if (error) {
      toast.error("Failed to add user");
    } else {
      toast.success("User added successfully");
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setReason("");
      setTrialEndDate(undefined);
      setAssignedTier("");
      setOpen(false);
      onAdded?.();
    }
    setSaving(false);
  };

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
        <UserPlus className="w-4 h-4" /> Add User
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <UserPlus className="w-4 h-4 text-primary" /> Add User Manually
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">First Name</label>
                <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="John" className="h-9 text-sm" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Last Name</label>
                <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Doe" className="h-9 text-sm" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Email *</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="john@example.com" className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Phone</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 555 123 4567" className="h-9 text-sm" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-muted-foreground">Reason Added</label>
                <div className="flex gap-1">
                  <button onClick={() => setShowNewReason(!showNewReason)} className="text-[10px] text-primary hover:underline">
                    + New Reason
                  </button>
                  <span className="text-muted-foreground text-[10px]">|</span>
                  <button onClick={() => setManageReasonsOpen(true)} className="text-[10px] text-muted-foreground hover:text-foreground">
                    Manage
                  </button>
                </div>
              </div>
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger className="text-sm h-9">
                  <SelectValue placeholder="Select reason..." />
                </SelectTrigger>
                <SelectContent>
                  {savedReasons.map((r) => (
                    <SelectItem key={r.id} value={r.reason}>
                      {r.reason}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {showNewReason && (
                <div className="flex gap-2 mt-2">
                  <Input
                    value={newReason}
                    onChange={(e) => setNewReason(e.target.value)}
                    placeholder="Enter new reason..."
                    className="h-8 text-xs"
                    onKeyDown={(e) => e.key === "Enter" && addReason()}
                  />
                  <Button size="sm" onClick={addReason} className="h-8 text-xs px-3">Save</Button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Trial End Date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("h-9 w-full justify-start text-left text-sm font-normal", !trialEndDate && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                      {trialEndDate ? format(trialEndDate, "dd MMM yyyy") : "Pick date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={trialEndDate} onSelect={setTrialEndDate} initialFocus />
                  </PopoverContent>
                </Popover>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Access Level</label>
                <Select value={assignedTier} onValueChange={setAssignedTier}>
                  <SelectTrigger className="text-sm h-9">
                    <SelectValue placeholder="Select tier..." />
                  </SelectTrigger>
                  <SelectContent>
                    {(["bronze", "silver", "gold", "platinum"] as const).map((t) => (
                      <SelectItem key={t} value={t}>{TIER_LABELS[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={submit} disabled={!email.trim() || saving}>
              {saving ? "Adding..." : "Add & Send Invite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Reasons Dialog */}
      <Dialog open={manageReasonsOpen} onOpenChange={setManageReasonsOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">Manage Reasons</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {savedReasons.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No reasons saved yet</p>
            ) : (
              savedReasons.map((r) => (
                <div key={r.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30 border border-border/30">
                  <span className="text-xs text-foreground">{r.reason}</span>
                  <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-destructive hover:text-destructive" onClick={() => deleteReason(r.id)}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))
            )}
          </div>
          <div className="flex gap-2">
            <Input
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              placeholder="New reason..."
              className="h-8 text-xs"
              onKeyDown={(e) => e.key === "Enter" && addReason()}
            />
            <Button size="sm" onClick={addReason} className="h-8 text-xs px-3">
              <Plus className="w-3 h-3" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
