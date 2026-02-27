import { useState, useEffect, useCallback } from "react";
import AffirmationCard from "@/components/budget/AffirmationCard";
import { getCurrencySymbol } from "@/lib/currencyUtils";
import { TrendingUp, TrendingDown, Plus, Minus, Wallet, Pencil, Trash2, Check, X, ChevronDown, ChevronRight, CalendarClock, CalendarIcon, Bell, Lock, Unlock, BellRing, Share2, UserPlus, Eye, EyeOff } from "lucide-react";
import { useBalanceVisibility } from "@/context/BalanceVisibilityContext";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import ShareAccountDialog from "@/components/ShareAccountDialog";
import SharedAccountsBanner from "@/components/SharedAccountsBanner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@/hooks/useAuth";
import { subscribeToPush, isPushSubscribed } from "@/lib/pushNotifications";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { CapitalAdjustment, AddCapitalAdjustmentFn } from "@/pages/Index";
import type { TradingAccount } from "@/hooks/useTradeData";

type Frequency = "weekly" | "biweekly" | "monthly";
type PaymentMode = "one-off" | "recurring";

const frequencyLabels: Record<Frequency, string> = {
  weekly: "Weekly",
  biweekly: "Bi-Weekly",
  monthly: "Monthly",
};

const BUBBLE_COLORS = [
  { name: "Default", value: "" },
  { name: "Blue", value: "210 100% 50%" },
  { name: "Purple", value: "270 70% 55%" },
  { name: "Green", value: "142 70% 45%" },
  { name: "Orange", value: "25 95% 55%" },
  { name: "Pink", value: "330 80% 60%" },
  { name: "Red", value: "0 80% 55%" },
  { name: "Teal", value: "180 70% 45%" },
  { name: "Gold", value: "45 90% 50%" },
];

interface AccountSummary {
  accountId: string;
  name: string;
  initialCapital: number;
  totalAdjustments: number;
  totalPnl: number;
  accountSize: number;
  bubbleColor: string;
  currency: string;
}

interface MyAccountsProps {
  accountSize: number;
  initialCapital: number;
  capitalAdjustments: CapitalAdjustment[];
  addCapitalAdjustment: AddCapitalAdjustmentFn;
  updateCapitalAdjustment: (adjId: number, type: "deposit" | "withdrawal", amount: number) => void;
  deleteCapitalAdjustment: (adjId: number) => void;
  totalPnl: number;
  totalAdjustments: number;
  accounts: TradingAccount[];
  activeAccountId: string | null;
  onSelectAccount: (id: string) => void;
  onRenameAccount: (id: string, name: string) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
  fetchAllAccountsData: () => Promise<any[]>;
  fetchAllAdjustments: () => Promise<any[]>;
  autoShowCapital?: boolean;
  defaultCurrency?: string;
}

const MyAccounts = ({
  accountSize,
  initialCapital,
  capitalAdjustments,
  addCapitalAdjustment,
  updateCapitalAdjustment,
  deleteCapitalAdjustment,
  totalPnl,
  totalAdjustments,
  accounts,
  activeAccountId,
  onSelectAccount,
  onRenameAccount,
  onDeleteAccount,
  fetchAllAccountsData,
  fetchAllAdjustments,
  autoShowCapital = false,
  defaultCurrency,
}: MyAccountsProps) => {
  const activeAccount = accounts.find(a => a.id === activeAccountId);
  const activeCurrSym = getCurrencySymbol(activeAccount?.currency || defaultCurrency);
  const { user } = useAuth();
  const [showCapitalMgmt, setShowCapitalMgmt] = useState(autoShowCapital);
  const [capitalInput, setCapitalInput] = useState("");
  const [capitalAction, setCapitalAction] = useState<"deposit" | "withdrawal" | null>(null);
  const [paymentMode, setPaymentMode] = useState<PaymentMode | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editType, setEditType] = useState<"deposit" | "withdrawal">("deposit");
  const [editAmount, setEditAmount] = useState("");
  const [oneOffDate, setOneOffDate] = useState<Date>(new Date());

  // Recurring payment state (DCA-style)
  const [frequency, setFrequency] = useState<Frequency>("weekly");
  const [startDate, setStartDate] = useState<Date>();
  const [recurringAmount, setRecurringAmount] = useState("");
  const [recurringLocked, setRecurringLocked] = useState(false);
  const [recurringExpanded, setRecurringExpanded] = useState(true);
  const [alertDaysBefore, setAlertDaysBefore] = useState<number>(3);
  const [alertOnDay, setAlertOnDay] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [withdrawMode, setWithdrawMode] = useState<"fixed" | "percent">("fixed");
  const [withdrawPercent, setWithdrawPercent] = useState("");

  // All accounts summaries
  const [accountSummaries, setAccountSummaries] = useState<AccountSummary[]>([]);
  const [expandedAccounts, setExpandedAccounts] = useState<Set<string>>(new Set());
  const { isHidden: isAccountHidden, toggleVisibility } = useBalanceVisibility();
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [editAccountName, setEditAccountName] = useState("");
  const [editAccountCapital, setEditAccountCapital] = useState("");
  const [editAccountColor, setEditAccountColor] = useState("");
  const [editAccountCurrency, setEditAccountCurrency] = useState("");
  const [shareAccountId, setShareAccountId] = useState<string | null>(null);
  const [shareAccountName, setShareAccountName] = useState("");
  const [sharedAccountIds, setSharedAccountIds] = useState<Set<string>>(new Set());
  const [sharedMembers, setSharedMembers] = useState<{ email: string; displayName: string }[]>([]);
  const [selectedMember, setSelectedMember] = useState<string>("");
  const [customMembers, setCustomMembers] = useState<string[]>([]);
  const [newMemberName, setNewMemberName] = useState("");
  const [showAddMember, setShowAddMember] = useState(false);
  const loadAccountSummaries = useCallback(async () => {
    if (accounts.length === 0) return;
    const [allTrades, allAdj] = await Promise.all([
      fetchAllAccountsData(),
      fetchAllAdjustments(),
    ]);
    const summaries: AccountSummary[] = accounts.map((acc) => {
      const accTrades = allTrades.filter((t: any) => t.accountId === acc.id);
      const accAdj = allAdj.filter((a: any) => a.accountId === acc.id);
      const pnl = accTrades.reduce((sum: number, t: any) => {
        const val = parseFloat(String(t.pnl).replace(/[^0-9.\-]/g, "")) || 0;
        return sum + val;
      }, 0);
      const adj = accAdj.reduce((sum: number, a: any) => {
        return sum + (a.type === "deposit" ? a.amount : -a.amount);
      }, 0);
      const size = acc.initialCapital + adj + pnl;
      return {
        accountId: acc.id,
        name: acc.name,
        initialCapital: acc.initialCapital,
        totalAdjustments: adj,
        totalPnl: pnl,
        accountSize: size,
        bubbleColor: acc.bubbleColor || '',
        currency: acc.currency || 'USD',
      };
    });
    setAccountSummaries(summaries);
  }, [accounts, fetchAllAccountsData, fetchAllAdjustments]);

  useEffect(() => {
    loadAccountSummaries();
  }, [loadAccountSummaries]);

  useEffect(() => {
    if (autoShowCapital) setShowCapitalMgmt(true);
  }, [autoShowCapital]);

  // Fetch which accounts are shared
  useEffect(() => {
    if (!user || accounts.length === 0) return;
    const fetchSharedStatus = async () => {
      const { data } = await supabase
        .from("account_shares")
        .select("account_id")
        .in("account_id", accounts.map(a => a.id));
      if (data) {
        setSharedAccountIds(new Set((data as any[]).map(d => d.account_id)));
      }
    };
    fetchSharedStatus();
  }, [user, accounts]);

  // Fetch shared members for the active account
  useEffect(() => {
    if (!user || !activeAccountId || !sharedAccountIds.has(activeAccountId)) {
      setSharedMembers([]);
      setSelectedMember(user?.email || "");
      return;
    }
    const fetchMembers = async () => {
      const { data: shares } = await supabase
        .from("account_shares")
        .select("shared_with_email, owner_id")
        .eq("account_id", activeAccountId)
        .eq("status", "accepted");

      const members: { email: string; displayName: string }[] = [];
      // Add current user
      if (user.email) members.push({ email: user.email, displayName: user.email.split("@")[0] });
      // Add shared members' emails
      if (shares) {
        (shares as any[]).forEach(s => {
          if (s.shared_with_email && s.shared_with_email !== user.email) {
            members.push({ email: s.shared_with_email, displayName: s.shared_with_email.split("@")[0] });
          }
        });
      }
      setSharedMembers(members);
      setSelectedMember(user.email || "");
    };
    fetchMembers();
  }, [user, activeAccountId, sharedAccountIds]);
  const isActiveAccountShared = activeAccountId ? sharedAccountIds.has(activeAccountId) : false;
  const isProfit = accountSize >= initialCapital;

  const handleAdjustment = () => {
    if (!capitalAction) return;
    const amount = parseFloat(capitalInput);
    if (isNaN(amount) || amount <= 0) return;
    const dateStr = oneOffDate ? format(oneOffDate, "yyyy-MM-dd") : undefined;
    const memberEmail = isActiveAccountShared ? selectedMember : undefined;
    addCapitalAdjustment(capitalAction, amount, dateStr, memberEmail);
    setCapitalInput("");
    setCapitalAction(null);
    setPaymentMode(null);
    setOneOffDate(new Date());
    toast.success(`${capitalAction === "deposit" ? "Deposit" : "Withdrawal"} of ${getCurrencySymbol(accounts.find(a => a.id === activeAccountId)?.currency)}${amount.toLocaleString(undefined, { minimumFractionDigits: 2 })} confirmed${memberEmail ? ` for ${memberEmail}` : ""}.`);
  };

  const handleLockRecurring = async () => {
    if (!capitalAction || !user) return;
    const val = parseFloat(recurringAmount);
    if (isNaN(val) || val <= 0 || !startDate) return;
    setRecurringLocked(true);
    setRecurringExpanded(false);

    const success = await subscribeToPush(user.id);
    if (success) {
      setPushEnabled(true);
      toast.success(`Recurring ${capitalAction === "deposit" ? "payment" : "withdrawal"} set! Push notifications enabled.`);
    } else {
      toast.info(`Recurring ${capitalAction === "deposit" ? "payment" : "withdrawal"} set. Enable push notifications for reminders.`);
    }
  };

  const handleEnablePush = async () => {
    if (!user) return;
    const success = await subscribeToPush(user.id);
    if (success) {
      setPushEnabled(true);
      toast.success("Push notifications enabled!");
    } else {
      toast.error("Could not enable notifications. Check your browser settings.");
    }
  };

  const startEdit = (adj: CapitalAdjustment) => {
    setEditingId(adj.id);
    setEditType(adj.type);
    setEditAmount(adj.amount.toString());
  };

  const saveEdit = () => {
    if (editingId === null) return;
    const amount = parseFloat(editAmount);
    if (isNaN(amount) || amount <= 0) return;
    updateCapitalAdjustment(editingId, editType, amount);
    setEditingId(null);
  };

  const cancelEdit = () => setEditingId(null);

  const formatDateTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };

  const resetFlow = () => {
    setCapitalAction(null);
    setPaymentMode(null);
    setRecurringLocked(false);
    setRecurringExpanded(true);
    setRecurringAmount("");
    setStartDate(undefined);
    setCapitalInput("");
    setWithdrawMode("fixed");
    setWithdrawPercent("");
    setOneOffDate(new Date());
  };

  return (
    <div className="space-y-6">
      <AffirmationCard page="my-accounts" />
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">My Accounts</h2>
          <p className="text-muted-foreground text-sm mt-1">View your account balance and manage capital</p>
        </div>
        {accountSummaries.length > 0 && (
          <div className="bg-card border border-border rounded-lg px-5 py-3 flex items-center gap-3">
            <div className="transition-opacity duration-300">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">{accountSummaries.every(a => isAccountHidden(a.accountId)) ? "••••••" : "Total Balance"}</p>
              <p className={`text-xl font-bold font-mono transition-opacity duration-300 ${accountSummaries.reduce((s, a) => s + a.accountSize, 0) >= 0 ? "text-profit" : "text-loss"}`}>
                {accountSummaries.some(a => isAccountHidden(a.accountId))
                  ? "••••••"
                  : `$${accountSummaries.reduce((s, a) => s + a.accountSize, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </p>
            </div>
            <button
              onClick={() => {
                const anyHidden = accountSummaries.some(a => isAccountHidden(a.accountId));
                if (anyHidden) {
                  accountSummaries.forEach(a => { if (isAccountHidden(a.accountId)) toggleVisibility(a.accountId); });
                } else {
                  accountSummaries.forEach(a => toggleVisibility(a.accountId));
                }
              }}
              className="p-1.5 rounded hover:bg-accent/40 transition-colors text-muted-foreground hover:text-foreground"
              title={accountSummaries.some(a => isAccountHidden(a.accountId)) ? "Show all balances" : "Hide all balances"}
            >
              {accountSummaries.some(a => isAccountHidden(a.accountId)) ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        )}
      </div>

      {/* Pending share invitations */}
      <SharedAccountsBanner onAccepted={loadAccountSummaries} />

      {/* All Accounts - Live Account Size Banners */}
      {accountSummaries.length > 0 ? (
        <div className="space-y-3">
          {accountSummaries.map((summary) => {
            const isSummaryProfit = summary.accountSize >= summary.initialCapital;
            const isActive = summary.accountId === activeAccountId;
            const isExpanded = expandedAccounts.has(summary.accountId);
            const toggleExpanded = () => {
              setExpandedAccounts(prev => {
                const next = new Set(prev);
                if (next.has(summary.accountId)) next.delete(summary.accountId);
                else next.add(summary.accountId);
                return next;
              });
              onSelectAccount(summary.accountId);
            };
            return (
              <Collapsible key={summary.accountId} open={isExpanded} onOpenChange={toggleExpanded}>
                <div
                  className={`border rounded-lg transition-all ${
                    isSummaryProfit ? "bg-profit/5 border-profit/20" : "bg-loss/5 border-loss/20"
                  } ${isActive ? "ring-2 ring-primary/40" : "opacity-80"}`}
                  style={summary.bubbleColor ? {
                    borderColor: `hsl(${summary.bubbleColor} / 0.5)`,
                    backgroundColor: `hsl(${summary.bubbleColor} / 0.12)`,
                    ...(isActive ? { boxShadow: `0 0 0 2px hsl(${summary.bubbleColor} / 0.6)` } : {}),
                  } : undefined}
                >
                  <CollapsibleTrigger asChild>
                    <div className="flex items-center justify-between p-5 cursor-pointer hover:bg-accent/20 transition-colors rounded-lg">
                      <div className="flex items-center gap-3">
                        {isSummaryProfit ? <TrendingUp className="w-5 h-5 text-profit" /> : <TrendingDown className="w-5 h-5 text-loss" />}
                        <div className="transition-opacity duration-300">
                          <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                            {isAccountHidden(summary.accountId) ? "••••••••" : summary.name}
                            {!isAccountHidden(summary.accountId) && <span className="text-xs text-muted-foreground font-normal">({summary.currency})</span>}
                            {!isAccountHidden(summary.accountId) && sharedAccountIds.has(summary.accountId) && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-medium">
                                <Share2 className="w-2.5 h-2.5" /> Shared
                              </span>
                            )}
                          </p>
                          <p className={`text-2xl font-bold font-mono transition-opacity duration-300 ${isAccountHidden(summary.accountId) ? "text-muted-foreground" : isSummaryProfit ? "text-profit" : "text-loss"}`}>
                            {isAccountHidden(summary.accountId)
                              ? "••••••"
                              : `${getCurrencySymbol(summary.currency)}${summary.accountSize.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleVisibility(summary.accountId);
                          }}
                          className="p-1 rounded hover:bg-accent/40 transition-colors text-muted-foreground hover:text-foreground"
                          title={isAccountHidden(summary.accountId) ? "Show balance" : "Hide balance"}
                        >
                          {isAccountHidden(summary.accountId)
                            ? <EyeOff className="w-4 h-4" />
                            : <Eye className="w-4 h-4" />}
                        </button>
                        {isActive && (
                          <span className="text-[10px] text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full font-medium">Active</span>
                        )}
                        <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform duration-200", isExpanded && "rotate-180")} />
                      </div>
                    </div>
                  </CollapsibleTrigger>
                  {!isAccountHidden(summary.accountId) && <CollapsibleContent>
                    <div className="px-5 pb-5 space-y-3">
                      {editingAccountId === summary.accountId ? (
                        <div className="space-y-2">
                          <div>
                            <label className="text-[10px] text-muted-foreground uppercase">Account Name</label>
                            <input
                              value={editAccountName}
                              onChange={(e) => setEditAccountName(e.target.value)}
                              className="w-full bg-muted border border-border rounded px-2 py-1 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                              autoFocus
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-muted-foreground uppercase">Initial Capital ({getCurrencySymbol(editAccountCurrency)})</label>
                            <input
                              type="number"
                              value={editAccountCapital}
                              onChange={(e) => setEditAccountCapital(e.target.value)}
                              className="w-full bg-muted border border-border rounded px-2 py-1 text-sm font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-muted-foreground uppercase">Bubble Colour</label>
                            <div className="flex flex-wrap gap-2 mt-1">
                              {BUBBLE_COLORS.map((c) => (
                                <button
                                  key={c.name}
                                  type="button"
                                  onClick={() => setEditAccountColor(c.value)}
                                  className={`w-7 h-7 rounded-full border-2 transition-all ${
                                    editAccountColor === c.value ? "border-foreground scale-110" : "border-border hover:border-muted-foreground"
                                  }`}
                                  style={{ backgroundColor: c.value ? `hsl(${c.value})` : 'hsl(var(--primary))' }}
                                  title={c.name}
                                />
                              ))}
                            </div>
                          </div>
                          <div>
                            <label className="text-[10px] text-muted-foreground uppercase">Currency</label>
                            <select
                              value={editAccountCurrency}
                              onChange={(e) => setEditAccountCurrency(e.target.value)}
                              className="w-full bg-muted border border-border rounded px-2 py-1 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 [&>option]:bg-card [&>option]:text-foreground"
                            >
                              {["USD","EUR","GBP","AUD","CAD","JPY","CHF","NZD","SGD","HKD","INR","BRL","ZAR","KRW","MXN"].map(c => (
                                <option key={c} value={c}>{c}</option>
                              ))}
                            </select>
                          </div>
                          <button
                            onClick={() => {
                              setShareAccountId(summary.accountId);
                              setShareAccountName(summary.name);
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-primary bg-primary/10 border border-primary/20 rounded-lg hover:bg-primary/20 transition-colors w-full justify-center"
                          >
                            <Share2 className="w-3.5 h-3.5" /> Share Account
                          </button>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={async () => {
                                if (editAccountName.trim()) {
                                  await onRenameAccount(summary.accountId, editAccountName.trim());
                                  const capVal = parseFloat(editAccountCapital);
                                  const updates: Record<string, any> = {};
                                  if (!isNaN(capVal) && capVal >= 0) updates.initial_capital = capVal;
                                  updates.bubble_color = editAccountColor;
                                  updates.currency = editAccountCurrency;
                                  await supabase.from("trading_accounts").update(updates).eq("id", summary.accountId);
                                  setEditingAccountId(null);
                                  loadAccountSummaries();
                                }
                              }}
                              className="flex items-center gap-1 px-2 py-1 text-xs text-profit hover:bg-profit/10 rounded font-medium"
                            >
                              <Check className="w-3.5 h-3.5" /> Save
                            </button>
                            <button onClick={() => setEditingAccountId(null)} className="flex items-center gap-1 px-2 py-1 text-xs text-loss hover:bg-loss/10 rounded font-medium">
                              <X className="w-3.5 h-3.5" /> Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setEditingAccountId(summary.accountId);
                              setEditAccountName(summary.name);
                              setEditAccountCapital(summary.initialCapital.toString());
                              setEditAccountColor(summary.bubbleColor);
                              setEditAccountCurrency(summary.currency);
                            }}
                            className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                            title="Edit account"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {accounts.length > 1 && (
                            <button
                              onClick={async () => {
                                await onDeleteAccount(summary.accountId);
                                loadAccountSummaries();
                              }}
                              className="p-1.5 text-muted-foreground hover:text-loss hover:bg-loss/10 rounded-lg transition-colors"
                              title="Delete account"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}
                      <div className="grid grid-cols-3 gap-3 text-center">
                        <div className="bg-background/50 rounded-lg p-2">
                          <p className="text-[10px] text-muted-foreground uppercase">Initial</p>
                          <p className="font-mono text-sm font-medium text-foreground">
                            {isAccountHidden(summary.accountId) ? "••••" : `${getCurrencySymbol(summary.currency)}${summary.initialCapital.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                          </p>
                        </div>
                        <div className="bg-background/50 rounded-lg p-2">
                          <p className="text-[10px] text-muted-foreground uppercase">Deposits/Withdrawals</p>
                          <p className={`font-mono text-sm font-medium ${summary.totalAdjustments >= 0 ? "text-profit" : "text-loss"}`}>
                            {isAccountHidden(summary.accountId) ? "••••" : `${summary.totalAdjustments >= 0 ? "+" : ""}${getCurrencySymbol(summary.currency)}${Math.abs(summary.totalAdjustments).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                          </p>
                        </div>
                        <div className="bg-background/50 rounded-lg p-2">
                          <p className="text-[10px] text-muted-foreground uppercase">Trade P&L</p>
                          <p className={`font-mono text-sm font-medium ${summary.totalPnl >= 0 ? "text-profit" : "text-loss"}`}>
                            {isAccountHidden(summary.accountId) ? "••••" : `${summary.totalPnl >= 0 ? "+" : ""}${getCurrencySymbol(summary.currency)}${Math.abs(summary.totalPnl).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CollapsibleContent>}
                </div>
              </Collapsible>
            );
          })}
        </div>
      ) : (
        /* Fallback: single active account banner */
        <div className={`border rounded-lg p-5 ${
          isProfit ? "bg-profit/5 border-profit/20" : "bg-loss/5 border-loss/20"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              {isProfit ? <TrendingUp className="w-5 h-5 text-profit" /> : <TrendingDown className="w-5 h-5 text-loss" />}
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Live Account Size</p>
                <p className={`text-2xl font-bold font-mono ${isProfit ? "text-profit" : "text-loss"}`}>
                  {activeCurrSym}{accountSize.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-background/50 rounded-lg p-2">
              <p className="text-[10px] text-muted-foreground uppercase">Initial</p>
              <p className="font-mono text-sm font-medium text-foreground">{activeCurrSym}{initialCapital.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="bg-background/50 rounded-lg p-2">
              <p className="text-[10px] text-muted-foreground uppercase">Deposits/Withdrawals</p>
              <p className={`font-mono text-sm font-medium ${totalAdjustments >= 0 ? "text-profit" : "text-loss"}`}>
                {totalAdjustments >= 0 ? "+" : ""}{activeCurrSym}{Math.abs(totalAdjustments).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="bg-background/50 rounded-lg p-2">
              <p className="text-[10px] text-muted-foreground uppercase">Trade P&L</p>
              <p className={`font-mono text-sm font-medium ${totalPnl >= 0 ? "text-profit" : "text-loss"}`}>
                {totalPnl >= 0 ? "+" : ""}{activeCurrSym}{Math.abs(totalPnl).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Capital Management */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <button
          onClick={() => setShowCapitalMgmt(!showCapitalMgmt)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-muted/50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <Wallet className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-foreground">Capital Management</h3>
          </div>
          {showCapitalMgmt ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
        </button>

        {showCapitalMgmt && (
          <div className="px-6 pb-6 space-y-4">

            {/* Step 1: Choose Account */}
            {accounts.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-bold">1</span>
                  <p className="text-sm font-medium text-foreground">Which account would you like to add or withdraw from?</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {accounts.map((acc) => (
                    <button
                      key={acc.id}
                      onClick={() => onSelectAccount(acc.id)}
                      className={cn(
                        "flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all border",
                        acc.id === activeAccountId
                          ? "bg-primary/10 text-primary border-primary/30"
                          : "bg-muted text-muted-foreground border-border hover:border-primary/20 hover:text-foreground"
                      )}
                    >
                      <span className={cn(
                        "w-2 h-2 rounded-full",
                        acc.id === activeAccountId ? "bg-primary" : "bg-muted-foreground/40"
                      )} />
                      {acc.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Member selector for shared accounts */}
            {isActiveAccountShared && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-bold">👤</span>
                  <p className="text-sm font-medium text-foreground">Who is making this deposit or withdrawal?</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sharedMembers.map((member) => (
                    <button
                      key={member.email}
                      onClick={() => setSelectedMember(member.email)}
                      className={cn(
                        "flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all border",
                        selectedMember === member.email
                          ? "bg-primary/10 text-primary border-primary/30 shadow-md"
                          : "bg-muted text-muted-foreground border-border hover:border-primary/20 hover:text-foreground"
                      )}
                    >
                      <span className="text-base">👤</span>
                      <span>{member.displayName}</span>
                      {member.email === user?.email && (
                        <span className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded-full">Me</span>
                      )}
                    </button>
                  ))}
                  {customMembers.map((name) => (
                    <button
                      key={name}
                      onClick={() => setSelectedMember(name)}
                      className={cn(
                        "flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all border",
                        selectedMember === name
                          ? "bg-primary/10 text-primary border-primary/30 shadow-md"
                          : "bg-muted text-muted-foreground border-border hover:border-primary/20 hover:text-foreground"
                      )}
                    >
                      <span className="text-base">👤</span>
                      <span>{name}</span>
                    </button>
                  ))}
                  {/* Add new member button */}
                  {!showAddMember ? (
                    <button
                      onClick={() => setShowAddMember(true)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all border border-dashed border-border text-muted-foreground hover:border-primary/30 hover:text-primary"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Add Name
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        placeholder="Enter name..."
                        className="bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 w-40"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && newMemberName.trim()) {
                            setCustomMembers(prev => [...prev, newMemberName.trim()]);
                            setSelectedMember(newMemberName.trim());
                            setNewMemberName("");
                            setShowAddMember(false);
                          }
                        }}
                      />
                      <button
                        onClick={() => {
                          if (newMemberName.trim()) {
                            setCustomMembers(prev => [...prev, newMemberName.trim()]);
                            setSelectedMember(newMemberName.trim());
                            setNewMemberName("");
                            setShowAddMember(false);
                          }
                        }}
                        className="p-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => { setShowAddMember(false); setNewMemberName(""); }}
                        className="p-2 rounded-lg bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 2: Choose action */}
            {!capitalAction && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-bold">2</span>
                  <p className="text-sm font-medium text-foreground">What would you like to do?</p>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setCapitalAction("deposit")}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-profit/10 text-profit border border-profit/20 rounded-lg text-sm font-medium hover:bg-profit/20 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Add Capital
                  </button>
                  <button
                    onClick={() => setCapitalAction("withdrawal")}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-loss/10 text-loss border border-loss/20 rounded-lg text-sm font-medium hover:bg-loss/20 transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                    Withdraw Capital
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Choose payment mode */}
            {capitalAction && !paymentMode && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-bold">3</span>
                    <p className="text-sm font-medium text-foreground">
                      {capitalAction === "deposit" ? "➕ Adding Capital" : "➖ Withdrawing Capital"}
                    </p>
                  </div>
                  <button onClick={resetFlow} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                    ← Back
                  </button>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setPaymentMode("one-off")}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-medium transition-all border",
                      "bg-muted text-foreground border-border hover:border-primary/30 hover:bg-primary/5"
                    )}
                  >
                    <Wallet className="w-4 h-4" />
                    One-Off Payment
                  </button>
                  <button
                    onClick={() => setPaymentMode("recurring")}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-medium transition-all border",
                      "bg-muted text-foreground border-border hover:border-primary/30 hover:bg-primary/5"
                    )}
                  >
                    <CalendarClock className="w-4 h-4" />
                    Recurring
                  </button>
                </div>
              </div>
            )}

            {/* One-Off Payment Flow */}
            {capitalAction && paymentMode === "one-off" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-foreground">
                    {capitalAction === "deposit" ? "➕ One-Off Deposit" : "➖ One-Off Withdrawal"}
                  </p>
                  <button onClick={() => setPaymentMode(null)} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                    ← Back
                  </button>
                </div>
                <div className="space-y-3">
                  <div className="flex gap-3 items-end">
                    <div className="flex-1">
                      <label className="text-sm text-muted-foreground block mb-1.5">Amount ({activeCurrSym})</label>
                      <input
                        type="number"
                        value={capitalInput}
                        onChange={(e) => setCapitalInput(e.target.value)}
                        placeholder="1000"
                        className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                      />
                    </div>
                    <div>
                      <label className="text-sm text-muted-foreground block mb-1.5">Date</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-[160px] justify-start text-left font-normal",
                              !oneOffDate && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {oneOffDate ? format(oneOffDate, "PP") : <span>Pick a date</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={oneOffDate}
                            onSelect={(date) => date && setOneOffDate(date)}
                            initialFocus
                            className={cn("p-3 pointer-events-auto")}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                  <button
                    onClick={handleAdjustment}
                    className={`w-full flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      capitalAction === "deposit"
                        ? "bg-profit/10 text-profit border border-profit/20 hover:bg-profit/20"
                        : "bg-loss/10 text-loss border border-loss/20 hover:bg-loss/20"
                    }`}
                  >
                    {capitalAction === "deposit" ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                    Confirm {capitalAction === "deposit" ? "Deposit" : "Withdrawal"}
                  </button>
                </div>
              </div>
            )}

            {/* Recurring Payment Flow */}
            {capitalAction && paymentMode === "recurring" && (
              <div className={`bg-card border-2 rounded-lg overflow-hidden ${recurringLocked ? "border-profit/30" : "border-border"}`}>
                <button
                  onClick={() => recurringLocked ? setRecurringExpanded(!recurringExpanded) : setRecurringExpanded(true)}
                  className="w-full flex items-center justify-between px-5 py-3 hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-primary" />
                    <h4 className="font-semibold text-foreground text-sm">
                      {capitalAction === "deposit" ? "Set Up Recurring Payments" : "Set Up Recurring Withdrawals"}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    {recurringLocked && (
                      <span className="flex items-center gap-1 text-xs text-profit bg-profit/10 border border-profit/20 px-2 py-0.5 rounded-full">
                        <Lock className="w-3 h-3" />
                        Active
                      </span>
                    )}
                    {!recurringLocked && (
                      <button onClick={(e) => { e.stopPropagation(); setPaymentMode(null); }} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                        ← Back
                      </button>
                    )}
                    {recurringLocked && (
                      recurringExpanded
                        ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
                        : <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    )}
                  </div>
                </button>

                {/* Collapsed summary */}
                {recurringLocked && !recurringExpanded && startDate && (
                  <div className="px-5 pb-3 space-y-2">
                    <div className="text-xs font-mono text-profit space-y-0.5">
                      <p>🔒 {capitalAction === "deposit" ? "Depositing" : "Withdrawing"} {capitalAction === "withdrawal" && withdrawMode === "percent" ? `${withdrawPercent}% of profit` : `$${parseFloat(recurringAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}`} {frequencyLabels[frequency].toLowerCase()} starting {format(startDate, "PPP")}</p>
                      <p>🔔 Alert {alertDaysBefore} day{alertDaysBefore > 1 ? "s" : ""} before{alertOnDay ? " + morning of due date" : ""}</p>
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      ⚠️ All transactions require your manual confirmation before updating your balance.
                    </p>
                  </div>
                )}

                {/* Expanded form */}
                {recurringExpanded && (
                  <div className="px-5 pb-5 space-y-4">
                    {recurringLocked && (
                      <div className="flex justify-end">
                        <button
                          onClick={() => setRecurringLocked(false)}
                          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded border border-border hover:border-primary/50"
                        >
                          <Unlock className="w-3 h-3" />
                          Unlock to Edit
                        </button>
                      </div>
                    )}

                    {/* Frequency */}
                    <div>
                      <label className="text-sm text-muted-foreground block mb-2">Frequency</label>
                      <div className="flex gap-2">
                        {(["weekly", "biweekly", "monthly"] as Frequency[]).map((f) => (
                          <button
                            key={f}
                            onClick={() => !recurringLocked && setFrequency(f)}
                            disabled={recurringLocked}
                            className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all border ${
                              frequency === f
                                ? "bg-primary/10 text-primary border-primary/30"
                                : "bg-muted text-muted-foreground border-border hover:border-primary/20 hover:text-foreground"
                            } disabled:opacity-60 disabled:cursor-not-allowed`}
                          >
                            <CalendarClock className="w-3.5 h-3.5" />
                            {frequencyLabels[f]}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Start Date */}
                    <div>
                      <label className="text-sm text-muted-foreground block mb-1.5">Start Date</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            disabled={recurringLocked}
                            className={cn(
                              "w-full justify-start text-left font-normal bg-muted border-border",
                              !startDate && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {startDate ? format(startDate, "PPP") : <span>Pick a start date</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={startDate}
                            onSelect={setStartDate}
                            initialFocus
                            className={cn("p-3 pointer-events-auto")}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    {/* Alerts */}
                    <div>
                      <label className="text-sm text-muted-foreground block mb-2">
                        <Bell className="w-3.5 h-3.5 inline mr-1.5" />
                        {capitalAction === "deposit" ? "Payment" : "Withdrawal"} Alerts
                      </label>
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-foreground whitespace-nowrap">Remind me</span>
                          <div className="flex gap-1.5">
                            {[1, 2, 3, 5, 7].map((d) => (
                              <button
                                key={d}
                                onClick={() => !recurringLocked && setAlertDaysBefore(d)}
                                disabled={recurringLocked}
                                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-all border ${
                                  alertDaysBefore === d
                                    ? "bg-primary/10 text-primary border-primary/30"
                                    : "bg-muted text-muted-foreground border-border hover:border-primary/20"
                                } disabled:opacity-60 disabled:cursor-not-allowed`}
                              >
                                {d}d
                              </button>
                            ))}
                          </div>
                          <span className="text-sm text-foreground whitespace-nowrap">before</span>
                        </div>

                        <button
                          onClick={() => !recurringLocked && setAlertOnDay(!alertOnDay)}
                          disabled={recurringLocked}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all border w-full ${
                            alertOnDay
                              ? "bg-primary/10 text-primary border-primary/30"
                              : "bg-muted text-muted-foreground border-border hover:border-primary/20"
                          } disabled:opacity-60 disabled:cursor-not-allowed`}
                        >
                          <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${alertOnDay ? "border-primary bg-primary" : "border-muted-foreground"}`}>
                            {alertOnDay && <span className="text-primary-foreground text-[10px]">✓</span>}
                          </div>
                          Alert on the morning {capitalAction === "deposit" ? "payment" : "withdrawal"} is due
                        </button>
                      </div>
                    </div>

                    {/* Amount & Lock */}
                    <div className="space-y-3">
                      {/* Withdraw mode toggle - only for withdrawals */}
                      {capitalAction === "withdrawal" && (
                        <div>
                          <label className="text-sm text-muted-foreground block mb-2">Withdrawal Method</label>
                          <div className="flex gap-2">
                            <button
                              onClick={() => !recurringLocked && setWithdrawMode("fixed")}
                              disabled={recurringLocked}
                              className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-all border ${
                                withdrawMode === "fixed"
                                  ? "bg-primary/10 text-primary border-primary/30"
                                  : "bg-muted text-muted-foreground border-border hover:border-primary/20"
                              } disabled:opacity-60 disabled:cursor-not-allowed`}
                            >
                              Fixed Amount ($)
                            </button>
                            <button
                              onClick={() => !recurringLocked && setWithdrawMode("percent")}
                              disabled={recurringLocked}
                              className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-all border ${
                                withdrawMode === "percent"
                                  ? "bg-primary/10 text-primary border-primary/30"
                                  : "bg-muted text-muted-foreground border-border hover:border-primary/20"
                              } disabled:opacity-60 disabled:cursor-not-allowed`}
                            >
                              % of Profit
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Amount input */}
                      <div className="flex gap-3 items-end">
                        <div className="flex-1">
                          {capitalAction === "withdrawal" && withdrawMode === "percent" ? (
                            <>
                              <label className="text-sm text-muted-foreground block mb-1.5">
                                Percentage of Profit to Withdraw
                              </label>
                              <div className="flex gap-2 mb-2">
                                {[10, 25, 50, 75].map((p) => (
                                  <button
                                    key={p}
                                    onClick={() => !recurringLocked && setWithdrawPercent(String(p))}
                                    disabled={recurringLocked}
                                    className={`flex-1 px-2 py-1.5 rounded-md text-xs font-medium transition-all border ${
                                      withdrawPercent === String(p)
                                        ? "bg-loss/10 text-loss border-loss/30"
                                        : "bg-muted text-muted-foreground border-border hover:border-loss/20"
                                    } disabled:opacity-60 disabled:cursor-not-allowed`}
                                  >
                                    {p}%
                                  </button>
                                ))}
                              </div>
                              <input
                                type="number"
                                value={withdrawPercent}
                                onChange={(e) => setWithdrawPercent(e.target.value)}
                                placeholder="25"
                                min="1"
                                max="100"
                                disabled={recurringLocked}
                                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                              />
                              {withdrawPercent && totalPnl > 0 && (
                                <p className="text-xs text-muted-foreground mt-1.5">
                                  Current profit: <span className="text-profit font-mono">${totalPnl.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                  {" → "}Withdrawal: <span className="text-loss font-mono font-medium">
                                    ${(totalPnl * (parseFloat(withdrawPercent) || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                  </span>
                                </p>
                              )}
                              {totalPnl <= 0 && (
                                <p className="text-xs text-loss mt-1.5">No profit available to withdraw from.</p>
                              )}
                            </>
                          ) : (
                            <>
                              <label className="text-sm text-muted-foreground block mb-1.5">
                                {capitalAction === "deposit" ? "Payment" : "Withdrawal"} Amount ($)
                              </label>
                              <input
                                type="number"
                                value={recurringAmount}
                                onChange={(e) => setRecurringAmount(e.target.value)}
                                placeholder="500"
                                disabled={recurringLocked}
                                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                              />
                            </>
                          )}
                        </div>
                        {!recurringLocked ? (
                          <button
                            onClick={handleLockRecurring}
                            className="flex items-center gap-1.5 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            Set & Lock
                          </button>
                        ) : (
                          <div className="flex items-center gap-1.5 px-5 py-2.5 bg-profit/10 text-profit border border-profit/20 rounded-lg text-sm font-medium whitespace-nowrap">
                            <Lock className="w-3.5 h-3.5" />
                            Locked
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Confirmation notice */}
                    <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-muted/50 border border-border">
                      <span className="text-sm">⚠️</span>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        <span className="font-medium text-foreground">Manual confirmation required.</span>{" "}
                        Recurring {capitalAction === "deposit" ? "payments" : "withdrawals"} will send you a reminder notification. You must manually confirm each transaction to ensure your capital balance stays accurate.
                      </p>
                    </div>

                    {recurringLocked && startDate && (
                      <div className="space-y-2">
                        <div className="text-xs font-mono text-profit space-y-0.5">
                          <p>🔒 {capitalAction === "deposit" ? "Depositing" : "Withdrawing"} ${parseFloat(recurringAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })} {frequencyLabels[frequency].toLowerCase()} starting {format(startDate, "PPP")}</p>
                          <p>🔔 Alert {alertDaysBefore} day{alertDaysBefore > 1 ? "s" : ""} before{alertOnDay ? " + morning of due date" : ""}</p>
                        </div>

                        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs border ${
                          pushEnabled
                            ? "bg-profit/5 border-profit/20 text-profit"
                            : "bg-muted border-border text-muted-foreground"
                        }`}>
                          <BellRing className="w-3.5 h-3.5" />
                          {pushEnabled ? (
                            <span>Push notifications active</span>
                          ) : (
                            <>
                              <span>Push notifications not enabled</span>
                              <button
                                onClick={handleEnablePush}
                                className="ml-auto text-primary hover:underline font-medium"
                              >
                                Enable
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Adjustment History */}
            {capitalAdjustments.length > 0 && (
              <div className="mt-2 space-y-1.5 max-h-48 overflow-y-auto border-t border-border pt-3">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">History</p>
                {capitalAdjustments.map((adj) => (
                  <div key={adj.id} className="flex items-center justify-between text-xs py-1.5 border-b border-border last:border-0">
                    {editingId === adj.id ? (
                      <>
                        <div className="flex items-center gap-2">
                          <select
                            value={editType}
                            onChange={(e) => setEditType(e.target.value as "deposit" | "withdrawal")}
                            className="bg-muted border border-border rounded px-1.5 py-1 text-xs text-foreground"
                          >
                            <option value="deposit">Deposit</option>
                            <option value="withdrawal">Withdrawal</option>
                          </select>
                          <input
                            type="number"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="w-24 bg-muted border border-border rounded px-2 py-1 text-xs font-mono text-foreground"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={saveEdit} className="p-1 rounded hover:bg-profit/10 text-profit transition-colors">
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={cancelEdit} className="p-1 rounded hover:bg-loss/10 text-loss transition-colors">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          {adj.type === "deposit" ? (
                            <Plus className="w-3 h-3 text-profit" />
                          ) : (
                            <Minus className="w-3 h-3 text-loss" />
                          )}
                          <span className="text-muted-foreground capitalize">{adj.type}</span>
                          {adj.userEmail && (
                            <span className="text-[10px] text-primary/80 bg-primary/10 px-1.5 py-0.5 rounded-full font-medium" title={adj.userEmail}>
                              👤 {adj.userEmail.includes("@") ? adj.userEmail.split('@')[0] : adj.userEmail}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`font-mono font-medium ${adj.type === "deposit" ? "text-profit" : "text-loss"}`}>
                            {adj.type === "deposit" ? "+" : "-"}${adj.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                          <span className="text-muted-foreground text-[10px]">{formatDateTime(adj.date)}</span>
                          <button onClick={() => startEdit(adj)} className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button onClick={() => deleteCapitalAdjustment(adj.id)} className="p-1 rounded hover:bg-loss/10 text-muted-foreground hover:text-loss transition-colors">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Share Account Dialog */}
      <ShareAccountDialog
        accountId={shareAccountId || ""}
        accountName={shareAccountName}
        open={!!shareAccountId}
        onClose={() => setShareAccountId(null)}
      />
    </div>
  );
};

export default MyAccounts;
