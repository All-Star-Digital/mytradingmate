import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import {
  Plus, Trash2, DollarSign, Calendar, Check, CreditCard, TrendingUp, TrendingDown,
  Wallet, RefreshCw, Edit2, X, Bell, AlertTriangle, Lock, Unlock, Upload, FileText, Eye, Search, Star, Download
} from "lucide-react";
import { downloadCSV } from "@/lib/csvExport";
import AdminAccountPicker from "./AdminAccountPicker";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { format, addDays, addWeeks, addMonths, addQuarters, addYears, differenceInDays, isPast, isToday } from "date-fns";
import type { SubscriptionTier } from "@/lib/tierConfig";
import BudgetIncomeAnalytics from "./BudgetIncomeAnalytics";
import { BUDGET_CHART_COLORS, getCategoryColor, buildColorMap } from '@/lib/chartColors';
import CategoryColorPicker from '@/components/budget/CategoryColorPicker';
import DevExpensesSection from "./DevExpensesSection";
import MarketingExpensesSection from "./MarketingExpensesSection";
import BusinessExpensesSection from "./BusinessExpensesSection";
import { useWidgetOrder } from "@/hooks/useWidgetOrder";
import { ReorderToggle, WidgetReorderControls } from "@/components/WidgetReorderControls";
import { convertCurrency } from "@/lib/currencyConversion";
import PaymentEditDialog from "./PaymentEditDialog";
import ConfirmPaidDialog from "./ConfirmPaidDialog";
import BudgetDuplicateChecker from "./BudgetDuplicateChecker";
import KaleidConfirmCheckbox from "./KaleidConfirmCheckbox";

interface Expense {
  id: string;
  name: string;
  amount: number;
  currency: string;
  category: string;
  icon: string;
  frequency: string;
  next_payment_date: string;
  is_recurring: boolean;
  is_paid: boolean;
  notes: string;
  created_at: string;
  document_urls: string[];
  locked: boolean;
}

interface Payment {
  id: string;
  expense_id: string | null;
  description: string;
  amount: number;
  currency: string;
  payment_type: string;
  paid_at: string;
  locked: boolean;
  confirmed: boolean;
}

interface Income {
  id: string;
  source: string;
  description: string;
  amount: number;
  currency: string;
  received_at: string;
  locked: boolean;
  confirmed: boolean;
}

// Income interface moved above

interface PayPalBalance {
  id: string;
  balance: number;
  currency: string;
  updated_at: string;
}

const DEFAULT_CATEGORIES = ["Hosting", "Software", "Marketing", "API Services", "Domain", "Insurance", "Taxes", "Office", "General", "Other"];
const FREQUENCIES = ["weekly", "fortnightly", "monthly", "quarterly", "yearly"];
const ICONS = ["💸", "🖥️", "📡", "🔧", "🏢", "📊", "🛡️", "🌐", "💳", "📱"];
const ADMIN_CURRENCIES = [
  { value: "USD", symbol: "$" }, { value: "AUD", symbol: "A$" }, { value: "EUR", symbol: "€" },
  { value: "GBP", symbol: "£" }, { value: "CAD", symbol: "C$" }, { value: "JPY", symbol: "¥" },
  { value: "CHF", symbol: "Fr" }, { value: "NZD", symbol: "NZ$" }, { value: "SGD", symbol: "S$" },
  { value: "INR", symbol: "₹" }, { value: "BRL", symbol: "R$" }, { value: "ZAR", symbol: "R" },
];
function getCurrencySymbol(code: string) {
  return ADMIN_CURRENCIES.find(c => c.value === code)?.symbol || "$";
}

// Colors now imported from @/lib/chartColors as BUDGET_CHART_COLORS

function advanceDate(dateStr: string, frequency: string): string {
  const d = new Date(dateStr);
  switch (frequency) {
    case "weekly": return format(addWeeks(d, 1), "yyyy-MM-dd");
    case "fortnightly": return format(addWeeks(d, 2), "yyyy-MM-dd");
    case "monthly": return format(addMonths(d, 1), "yyyy-MM-dd");
    case "quarterly": return format(addQuarters(d, 1), "yyyy-MM-dd");
    case "yearly": return format(addYears(d, 1), "yyyy-MM-dd");
    default: return format(addMonths(d, 1), "yyyy-MM-dd");
  }
}

interface AdminBudgetProps {
  users?: Array<{
    id: string;
    email: string;
    subscriptionTier: SubscriptionTier;
    billingCycle: string;
    subscriptionStartedAt: string | null;
    subscriptionExpiresAt: string | null;
    isPremium: boolean;
    created_at?: string;
  }>;
}

const AdminBudgetSection: React.FC<AdminBudgetProps> = ({ users = [] }) => {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [paypalBalance, setPaypalBalance] = useState<PayPalBalance | null>(null);
  const [referralCodes, setReferralCodes] = useState<any[]>([]);
  const [referralSignups, setReferralSignups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [customCategories, setCustomCategories] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('admin-budget-custom-categories') || '[]'); } catch { return []; }
  });
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');

  const CATEGORIES = [...new Set([...DEFAULT_CATEGORIES, ...customCategories])];

  const addCustomCategory = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed || CATEGORIES.includes(trimmed)) return;
    const updated = [...customCategories, trimmed];
    setCustomCategories(updated);
    localStorage.setItem('admin-budget-custom-categories', JSON.stringify(updated));
  };

  const removeCustomCategory = (name: string) => {
    const updated = customCategories.filter(c => c !== name);
    setCustomCategories(updated);
    localStorage.setItem('admin-budget-custom-categories', JSON.stringify(updated));
  };

  const BUDGET_SECTIONS = ['alerts', 'summary', 'actions-forms', 'donut-expenses', 'dev-expenses', 'marketing-expenses', 'income-payments', 'income-analytics'];
  const { order, isReordering, setIsReordering, moveUp, moveDown, resetOrder } = useWidgetOrder('admin-budget-order', BUDGET_SECTIONS);
  const [expandedSummary, setExpandedSummary] = useState<string | null>(null);
  const [paymentPeriod, setPaymentPeriod] = useState<'monthly' | 'quarterly' | 'yearly' | 'all'>('all');
  const [incomePeriod, setIncomePeriod] = useState<'monthly' | 'quarterly' | 'yearly' | 'all'>('all');

  // Form states
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [showIncomeForm, setShowIncomeForm] = useState(false);
  const [showOneOffForm, setShowOneOffForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editingBalance, setEditingBalance] = useState(false);
  const [balanceInput, setBalanceInput] = useState("");
  const [expenseSearch, setExpenseSearch] = useState("");
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState("all");
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [confirmPaidExpense, setConfirmPaidExpense] = useState<Expense | null>(null);

  // Expense form
  const [expName, setExpName] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expCurrency, setExpCurrency] = useState("USD");
  const [expCategory, setExpCategory] = useState("General");
  const [expIcon, setExpIcon] = useState("💸");
  const [expFrequency, setExpFrequency] = useState("monthly");
  const [expDate, setExpDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [expIsRecurring, setExpIsRecurring] = useState(true);
  const [expNotes, setExpNotes] = useState("");
  const [expDocFiles, setExpDocFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const docInputRef = useRef<HTMLInputElement>(null);
  const [expPaidFrom, setExpPaidFrom] = useState("");
  const [oneOffPaidFrom, setOneOffPaidFrom] = useState("");
  const [expKaleidConfirmed, setExpKaleidConfirmed] = useState(false);
  const [expKaleidConfirmedAt, setExpKaleidConfirmedAt] = useState<string | null>(null);

  // Income form
  const [incSource, setIncSource] = useState("Subscription");
  const [incDesc, setIncDesc] = useState("");
  const [incAmount, setIncAmount] = useState("");
  const [incCurrency, setIncCurrency] = useState("USD");
  const [incDate, setIncDate] = useState(format(new Date(), "yyyy-MM-dd"));

  // One-off form
  const [oneOffDesc, setOneOffDesc] = useState("");
  const [oneOffAmount, setOneOffAmount] = useState("");
  const [oneOffCurrency, setOneOffCurrency] = useState("USD");

  useEffect(() => { fetchAll(true); }, []);

  const fetchAll = async (isInitial = false) => {
    if (isInitial) setLoading(true);
    const [expRes, payRes, incRes, balRes, codesRes, signupsRes] = await Promise.all([
      supabase.from("admin_expenses").select("*").order("next_payment_date", { ascending: true }),
      supabase.from("admin_payments").select("*").order("paid_at", { ascending: false }),
      supabase.from("admin_income").select("*").order("received_at", { ascending: false }),
      supabase.from("admin_paypal_balance").select("*").order("updated_at", { ascending: false }).limit(1),
      supabase.from("referral_codes").select("*"),
      supabase.from("referral_signups").select("*"),
    ]);
    if (expRes.data) setExpenses(expRes.data as Expense[]);
    if (payRes.data) setPayments(payRes.data as Payment[]);
    if (incRes.data) setIncomes(incRes.data as Income[]);
    if (balRes.data && balRes.data.length > 0) setPaypalBalance(balRes.data[0] as PayPalBalance);
    if (codesRes.data) setReferralCodes(codesRes.data);
    if (signupsRes.data) setReferralSignups(signupsRes.data);
    setLoading(false);
  };

  // ─── Upcoming payment alerts ───
  const upcomingAlerts = useMemo(() => {
    return expenses
      .filter(e => e.is_recurring && !e.is_paid)
      .map(e => {
        const daysUntil = differenceInDays(new Date(e.next_payment_date), new Date());
        return { ...e, daysUntil };
      })
      .filter(e => e.daysUntil <= 7)
      .sort((a, b) => a.daysUntil - b.daysUntil);
  }, [expenses]);

  // ─── Donut chart data (converted to USD) ───
  const [usdRates, setUsdRates] = useState<Record<string, number>>({});
  const [ratesLoaded, setRatesLoaded] = useState(false);

  // Fetch exchange rates for all non-USD currencies used
  const nonUsdCurrenciesKey = useMemo(() => {
    const currencies = new Set<string>();
    expenses.forEach(e => { if (e.currency && e.currency !== 'USD') currencies.add(e.currency); });
    incomes.forEach(i => { if (i.currency && i.currency !== 'USD') currencies.add(i.currency); });
    payments.forEach(p => { if (p.currency && p.currency !== 'USD') currencies.add(p.currency); });
    return Array.from(currencies).sort().join(',');
  }, [expenses, incomes, payments]);

  useEffect(() => {
    if (!nonUsdCurrenciesKey) { setRatesLoaded(true); return; }
    const currencies = nonUsdCurrenciesKey.split(',');
    let cancelled = false;
    setRatesLoaded(false);
    (async () => {
      const newRates: Record<string, number> = {};
      for (const cur of currencies) {
        try {
          const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${cur}&symbols=USD`);
          const data = await res.json();
          if (data.rates?.USD) newRates[cur] = data.rates.USD;
        } catch { /* fallback to 1:1 */ }
      }
      if (!cancelled) { setUsdRates(newRates); setRatesLoaded(true); }
    })();
    return () => { cancelled = true; };
  }, [nonUsdCurrenciesKey]);

  const toUsd = useCallback((amount: number, currency: string): number => {
    if (!currency || currency === 'USD') return amount;
    const rate = usdRates[currency];
    return rate ? +(amount * rate).toFixed(2) : amount;
  }, [usdRates]);

  const donutData = useMemo(() => {
    const categoryMap: Record<string, number> = {};
    expenses.filter(e => e.is_recurring).forEach(e => {
      const amtUsd = toUsd(e.amount, e.currency);
      let monthly = amtUsd;
      switch (e.frequency) {
        case "weekly": monthly = amtUsd * 4.33; break;
        case "fortnightly": monthly = amtUsd * 2.17; break;
        case "quarterly": monthly = amtUsd / 3; break;
        case "yearly": monthly = amtUsd / 12; break;
      }
      categoryMap[e.category] = (categoryMap[e.category] || 0) + monthly;
    });
    return Object.entries(categoryMap).map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }));
  }, [expenses, toUsd]);

  // ─── Totals (all converted to USD) ───
  const totalMonthlyExpenses = useMemo(() => donutData.reduce((s, d) => s + d.value, 0), [donutData]);
  const totalIncome = useMemo(() => incomes.reduce((s, i) => s + toUsd(i.amount, i.currency), 0), [incomes, toUsd]);
  const totalPayments = useMemo(() => payments.reduce((s, p) => s + toUsd(p.amount, p.currency), 0), [payments, toUsd]);


  const getPeriodStart = useCallback((period: 'monthly' | 'quarterly' | 'yearly' | 'all') => {
    const now = new Date();
    switch (period) {
      case 'monthly': return new Date(now.getFullYear(), now.getMonth(), 1);
      case 'quarterly': return new Date(now.getFullYear(), now.getMonth() - 2, 1);
      case 'yearly': return new Date(now.getFullYear(), 0, 1);
      default: return null;
    }
  }, []);

  const filteredPayments = useMemo(() => {
    const start = getPeriodStart(paymentPeriod);
    if (!start) return payments;
    return payments.filter(p => new Date(p.paid_at) >= start);
  }, [payments, paymentPeriod, getPeriodStart]);

  const filteredIncomes = useMemo(() => {
    const start = getPeriodStart(incomePeriod);
    if (!start) return incomes;
    return incomes.filter(i => new Date(i.received_at) >= start);
  }, [incomes, incomePeriod, getPeriodStart]);

  const filteredTotalPayments = useMemo(() => filteredPayments.reduce((s, p) => s + toUsd(p.amount, p.currency), 0), [filteredPayments, toUsd]);
  const filteredTotalIncome = useMemo(() => filteredIncomes.reduce((s, i) => s + toUsd(i.amount, i.currency), 0), [filteredIncomes, toUsd]);
  // ─── Handlers ───
  const resetExpenseForm = () => {
    setExpName(""); setExpAmount(""); setExpCurrency("USD"); setExpCategory("General"); setExpIcon("💸");
    setExpFrequency("monthly"); setExpDate(format(new Date(), "yyyy-MM-dd"));
    setExpIsRecurring(true); setExpNotes(""); setEditingExpense(null); setShowExpenseForm(false);
    setExpDocFiles([]); setExpPaidFrom("");
    setExpKaleidConfirmed(false); setExpKaleidConfirmedAt(null);
  };

  const uploadDocuments = async (files: File[], expenseId: string): Promise<string[]> => {
    const urls: string[] = [];
    for (const file of files) {
      const ext = file.name.split('.').pop();
      const path = `budget/${expenseId}/${Date.now()}_${file.name}`;
      const { error } = await supabase.storage.from("admin-receipts").upload(path, file);
      if (error) { toast.error(`Upload failed: ${file.name}`); continue; }
      urls.push(path);
    }
    return urls;
  };

  const handleSaveExpense = async () => {
    if (!expName || !expAmount || !user) return;
    setUploading(true);
    try {
      const data: any = {
        name: expName, amount: parseFloat(expAmount), currency: expCurrency, category: expCategory, icon: expIcon,
        frequency: expFrequency, next_payment_date: expDate, is_recurring: expIsRecurring,
        notes: expNotes, created_by: user.id,
        kaleid_confirmed: expKaleidConfirmed,
        kaleid_confirmed_at: expKaleidConfirmed && !expKaleidConfirmedAt ? new Date().toISOString() : expKaleidConfirmedAt,
      };
      if (editingExpense) {
        if (expDocFiles.length > 0) {
          const newUrls = await uploadDocuments(expDocFiles, editingExpense.id);
          const existing = Array.isArray(editingExpense.document_urls) ? editingExpense.document_urls : [];
          data.document_urls = [...existing, ...newUrls];
        }
        await supabase.from("admin_expenses").update(data).eq("id", editingExpense.id);
        toast.success("Expense updated");
      } else {
        const { data: inserted, error } = await supabase.from("admin_expenses").insert(data).select().single();
        if (error) throw error;
        if (expDocFiles.length > 0 && inserted) {
          const urls = await uploadDocuments(expDocFiles, inserted.id);
          await supabase.from("admin_expenses").update({ document_urls: urls }).eq("id", inserted.id);
        }
        toast.success("Expense added");
      }
      resetExpenseForm();
      fetchAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
    }
    setUploading(false);
  };

  const handleDeleteExpense = async (id: string) => {
    await supabase.from("admin_expenses").delete().eq("id", id);
    toast.success("Expense deleted");
    fetchAll();
  };

  const handleToggleLock = async (table: "admin_expenses" | "admin_income" | "admin_payments", id: string, currentLocked: boolean) => {
    await supabase.from(table).update({ locked: !currentLocked } as any).eq("id", id);
    toast.success(!currentLocked ? "Locked" : "Unlocked");
    fetchAll();
  };

  const handleToggleConfirmed = async (table: "admin_income" | "admin_payments", id: string, currentConfirmed: boolean) => {
    await supabase.from(table).update({ confirmed: !currentConfirmed } as any).eq("id", id);
    toast.success(!currentConfirmed ? "✓ Confirmed" : "Unconfirmed");
    fetchAll();
  };

  const viewDocument = async (path: string) => {
    const { data } = await supabase.storage.from("admin-receipts").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
    else toast.error("Could not load document");
  };

  const handleConfirmPaid = async (expense: Expense, details: {
    receiptNumber: string; invoiceNumber: string; receiptUrl: string; kaliedConfirmed: boolean;
  }) => {
    if (!user) return;
    await supabase.from("admin_payments").insert({
      expense_id: expense.id, created_by: user.id, description: expense.name,
      amount: expense.amount, currency: expense.currency, payment_type: "recurring", locked: true,
      receipt_number: details.receiptNumber || "",
      invoice_number: details.invoiceNumber || "",
      receipt_url: details.receiptUrl || "",
    });
    const nextDate = advanceDate(expense.next_payment_date, expense.frequency);
    await supabase.from("admin_expenses").update({ next_payment_date: nextDate, locked: true }).eq("id", expense.id);
    if (paypalBalance) {
      const deductAmount = expense.currency !== 'USD' ? await convertCurrency(expense.amount, expense.currency, 'USD') : expense.amount;
      await supabase.from("admin_paypal_balance").update({
        balance: paypalBalance.balance - deductAmount, updated_by: user.id,
      }).eq("id", paypalBalance.id);
    }
    const kaliedNote = details.kaliedConfirmed ? " ✅ Kalied" : "";
    toast.success(`Paid ${expense.name} — ${getCurrencySymbol(expense.currency)}${expense.amount}${expense.currency !== 'USD' ? ` (≈$${toUsd(expense.amount, expense.currency).toFixed(2)} USD)` : ''}${kaliedNote}`);
    fetchAll();
  };

  const handleOneOffPayment = async () => {
    if (!oneOffDesc || !oneOffAmount || !user) return;
    const amt = parseFloat(oneOffAmount);
    await supabase.from("admin_payments").insert({
      created_by: user.id, description: oneOffDesc, amount: amt,
      currency: oneOffCurrency, payment_type: "one-off",
    });
    if (paypalBalance) {
      const deductAmount = oneOffCurrency !== 'USD' ? await convertCurrency(amt, oneOffCurrency, 'USD') : amt;
      await supabase.from("admin_paypal_balance").update({
        balance: paypalBalance.balance - deductAmount, updated_by: user.id,
      }).eq("id", paypalBalance.id);
    }
    toast.success(`One-off payment: ${getCurrencySymbol(oneOffCurrency)}${amt}${oneOffCurrency !== 'USD' ? ` (≈$${toUsd(amt, oneOffCurrency).toFixed(2)} USD)` : ''}`);
    setOneOffDesc(""); setOneOffAmount(""); setOneOffCurrency("USD"); setShowOneOffForm(false); setOneOffPaidFrom("");
    fetchAll();
  };

  const handleAddIncome = async () => {
    if (!incAmount || !user) return;
    const amt = parseFloat(incAmount);
    await supabase.from("admin_income").insert({
      created_by: user.id, source: incSource, description: incDesc,
      amount: amt, currency: incCurrency, received_at: new Date(incDate).toISOString(),
    });
    if (paypalBalance) {
      const addAmount = incCurrency !== 'USD' ? await convertCurrency(amt, incCurrency, 'USD') : amt;
      await supabase.from("admin_paypal_balance").update({
        balance: paypalBalance.balance + addAmount, updated_by: user.id,
      }).eq("id", paypalBalance.id);
    }
    toast.success(`Income recorded: ${getCurrencySymbol(incCurrency)}${amt}${incCurrency !== 'USD' ? ` (≈$${toUsd(amt, incCurrency).toFixed(2)} USD)` : ''}`);
    setIncSource("Subscription"); setIncDesc(""); setIncAmount(""); setIncCurrency("USD"); setIncDate(format(new Date(), "yyyy-MM-dd"));
    setShowIncomeForm(false);
    fetchAll();
  };

  const handleUpdateBalance = async () => {
    if (!user) return;
    const val = parseFloat(balanceInput);
    if (isNaN(val)) return;
    if (paypalBalance) {
      await supabase.from("admin_paypal_balance").update({ balance: val, updated_by: user.id }).eq("id", paypalBalance.id);
    } else {
      await supabase.from("admin_paypal_balance").insert({ balance: val, updated_by: user.id, currency: "USD" });
    }
    toast.success("PayPal balance updated");
    setEditingBalance(false);
    fetchAll();
  };

  const startEditExpense = (e: Expense) => {
    setEditingExpense(e); setExpName(e.name); setExpAmount(String(e.amount)); setExpCurrency(e.currency || "USD");
    setExpCategory(e.category); setExpIcon(e.icon); setExpFrequency(e.frequency);
    setExpDate(e.next_payment_date); setExpIsRecurring(e.is_recurring); setExpNotes(e.notes);
    setExpKaleidConfirmed((e as any).kaleid_confirmed || false);
    setExpKaleidConfirmedAt((e as any).kaleid_confirmed_at || null);
    setShowExpenseForm(true);
  };

  if (loading) return <div className="text-center py-8 text-muted-foreground">Loading budget…</div>;

  const renderBudgetSection = (sectionId: string) => {
    switch (sectionId) {
      case 'alerts':
        return upcomingAlerts.length > 0 ? (
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 space-y-2">
            <h3 className="text-sm font-bold text-yellow-400 flex items-center gap-2">
              <Bell className="w-4 h-4" /> Upcoming Payments (Next 7 Days)
            </h3>
            {upcomingAlerts.map(a => (
              <div key={a.id}
                onClick={() => setConfirmPaidExpense(a)}
                className="flex items-center justify-between text-sm cursor-pointer rounded-lg px-2 py-1.5 hover:bg-amber-500/10 transition-colors">
                <span className="text-foreground">
                  {a.icon} {a.name}
                  {a.daysUntil <= 0 ? (
                    <span className="ml-2 text-xs text-red-400 font-bold animate-pulse">⚠ OVERDUE</span>
                  ) : a.daysUntil <= 1 ? (
                    <span className="ml-2 text-xs text-yellow-400 font-bold">Due tomorrow</span>
                  ) : (
                    <span className="ml-2 text-xs text-muted-foreground">in {a.daysUntil} days</span>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-foreground">{getCurrencySymbol(a.currency)}{a.amount.toFixed(2)}{a.currency !== 'USD' ? <span className="text-[10px] text-muted-foreground ml-1">(≈${toUsd(a.amount, a.currency).toFixed(2)})</span> : null}</span>
                  <Check className="w-3.5 h-3.5 text-profit" />
                </div>
              </div>
            ))}
          </div>
        ) : null;

      case 'summary':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {/* PayPal Balance */}
              <button onClick={() => setExpandedSummary(expandedSummary === 'paypal' ? null : 'paypal')}
                className={cn("bg-card border rounded-xl p-4 text-left transition-colors hover:border-primary/40", expandedSummary === 'paypal' ? "border-primary" : "border-border")}>
                <div className="flex items-center gap-2 mb-1">
                  <Wallet className="w-4 h-4 text-blue-400" />
                  <span className="text-xs text-muted-foreground">PayPal Balance</span>
                </div>
                <div className="flex items-center gap-2">
                  <p className="text-2xl font-bold text-foreground font-mono">
                    ${paypalBalance ? paypalBalance.balance.toFixed(2) : "0.00"}
                  </p>
                  {!editingBalance && (
                    <span onClick={(e) => { e.stopPropagation(); setBalanceInput(String(paypalBalance?.balance || 0)); setEditingBalance(true); }}
                      className="text-muted-foreground hover:text-foreground"><Edit2 className="w-3.5 h-3.5" /></span>
                  )}
                </div>
                {paypalBalance && (
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Updated {format(new Date(paypalBalance.updated_at), "dd MMM yyyy HH:mm")}
                  </p>
                )}
              </button>

              {/* Monthly Expenses */}
              <button onClick={() => setExpandedSummary(expandedSummary === 'expenses' ? null : 'expenses')}
                className={cn("bg-card border rounded-xl p-4 text-left transition-colors hover:border-primary/40", expandedSummary === 'expenses' ? "border-primary" : "border-border")}>
                <div className="flex items-center gap-2 mb-1">
                  <TrendingDown className="w-4 h-4 text-red-400" />
                  <span className="text-xs text-muted-foreground">Monthly Expenses <span className="text-[9px] opacity-60">(USD)</span></span>
                </div>
                <p className="text-2xl font-bold text-foreground font-mono">${totalMonthlyExpenses.toFixed(2)}</p>
                <p className="text-[10px] text-muted-foreground mt-1">{expenses.filter(e => e.is_recurring).length} recurring items{nonUsdCurrenciesKey ? ' · auto-converted' : ''}</p>
              </button>

              {/* Total Income */}
              <button onClick={() => setExpandedSummary(expandedSummary === 'income' ? null : 'income')}
                className={cn("bg-card border rounded-xl p-4 text-left transition-colors hover:border-primary/40", expandedSummary === 'income' ? "border-primary" : "border-border")}>
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp className="w-4 h-4 text-profit" />
                  <span className="text-xs text-muted-foreground">Total Income <span className="text-[9px] opacity-60">(USD)</span></span>
                </div>
                <p className="text-2xl font-bold text-foreground font-mono">${filteredTotalIncome.toFixed(2)}</p>
                <div className="flex items-center gap-1 mt-1">
                  <p className="text-[10px] text-muted-foreground">{filteredIncomes.length} entries</p>
                  {incomePeriod !== 'all' && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{incomePeriod}</span>}
                </div>
              </button>

              {/* Total Paid Out */}
              <button onClick={() => setExpandedSummary(expandedSummary === 'paid' ? null : 'paid')}
                className={cn("bg-card border rounded-xl p-4 text-left transition-colors hover:border-primary/40", expandedSummary === 'paid' ? "border-primary" : "border-border")}>
                <div className="flex items-center gap-2 mb-1">
                  <CreditCard className="w-4 h-4 text-primary" />
                  <span className="text-xs text-muted-foreground">Total Paid Out <span className="text-[9px] opacity-60">(USD)</span></span>
                </div>
                <p className="text-2xl font-bold text-foreground font-mono">${filteredTotalPayments.toFixed(2)}</p>
                <div className="flex items-center gap-1 mt-1">
                  <p className="text-[10px] text-muted-foreground">{filteredPayments.length} payments</p>
                  {paymentPeriod !== 'all' && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{paymentPeriod}</span>}
                </div>
              </button>
            </div>

            {/* Inline edit for PayPal balance */}
            {editingBalance && (
              <div className="bg-card border border-border rounded-xl p-4 animate-fade-in">
                <h4 className="text-xs font-bold text-muted-foreground mb-2">Update PayPal Balance</h4>
                <div className="flex items-center gap-2">
                  <input type="number" value={balanceInput} onChange={e => setBalanceInput(e.target.value)}
                    className="flex-1 text-lg font-bold bg-muted border border-border rounded px-3 py-2 text-foreground font-mono" autoFocus />
                  <button onClick={handleUpdateBalance} className="p-2 rounded-lg bg-profit/20 text-profit hover:bg-profit/30"><Check className="w-4 h-4" /></button>
                  <button onClick={() => setEditingBalance(false)} className="p-2 rounded-lg bg-muted text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
                </div>
              </div>
            )}

            {/* Breakdown panels */}
            {expandedSummary === 'paypal' && paypalBalance && (
              <div className="bg-card border border-primary/30 rounded-xl p-4 animate-fade-in">
                <h4 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-blue-400" /> PayPal Balance Breakdown
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between p-2 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Current Balance</span>
                    <span className="font-mono font-bold text-foreground">${paypalBalance.balance.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Currency</span>
                    <span className="text-foreground">{paypalBalance.currency}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Last Updated</span>
                    <span className="text-foreground">{format(new Date(paypalBalance.updated_at), "dd MMM yyyy HH:mm")}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Balance − Monthly Expenses</span>
                    <span className={cn("font-mono font-bold", paypalBalance.balance - totalMonthlyExpenses >= 0 ? "text-profit" : "text-red-400")}>
                      ${(paypalBalance.balance - totalMonthlyExpenses).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {expandedSummary === 'expenses' && (
              <div className="bg-card border border-primary/30 rounded-xl p-4 animate-fade-in">
                <h4 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-red-400" /> Monthly Expenses Breakdown (USD)
                </h4>
                {donutData.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No recurring expenses</p>
                ) : (
                  <div className="space-y-1.5">
                    {donutData.sort((a, b) => b.value - a.value).map(d => (
                      <div key={d.name} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: getCategoryColor(d.name) }} />
                          <span className="text-sm text-foreground">{d.name}</span>
                          <span className="text-[10px] text-muted-foreground">
                            ({expenses.filter(e => e.is_recurring && e.category === d.name).length} items)
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-mono text-sm font-bold text-foreground">${d.value.toFixed(2)}/mo</span>
                          <span className="text-[10px] text-muted-foreground ml-2">
                            {totalMonthlyExpenses > 0 ? ((d.value / totalMonthlyExpenses) * 100).toFixed(1) : '0'}%
                          </span>
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-between pt-2 border-t border-border text-sm font-bold">
                      <span className="text-foreground">Total</span>
                      <span className="font-mono text-foreground">${totalMonthlyExpenses.toFixed(2)}/mo</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {expandedSummary === 'income' && (
              <div className="bg-card border border-primary/30 rounded-xl p-4 animate-fade-in">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-profit" /> Income Breakdown (USD)
                  </h4>
                  <div className="flex gap-1">
                    {(['all', 'monthly', 'quarterly', 'yearly'] as const).map(p => (
                      <button key={p} onClick={(e) => { e.stopPropagation(); setIncomePeriod(p); }}
                        className={cn("px-2 py-1 rounded-lg text-[10px] font-medium transition-colors",
                          incomePeriod === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}>
                        {p === 'all' ? 'All' : p.charAt(0).toUpperCase() + p.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                {filteredIncomes.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No income for this period</p>
                ) : (
                  <div className="space-y-1.5">
                    {(() => {
                      const bySource: Record<string, { total: number; count: number }> = {};
                      filteredIncomes.forEach(i => {
                        const key = i.source || 'Other';
                        if (!bySource[key]) bySource[key] = { total: 0, count: 0 };
                        bySource[key].total += toUsd(i.amount, i.currency);
                        bySource[key].count += 1;
                      });
                      return Object.entries(bySource)
                        .sort((a, b) => b[1].total - a[1].total)
                        .map(([source, data]) => (
                          <div key={source} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30">
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-foreground">{source}</span>
                              <span className="text-[10px] text-muted-foreground">({data.count} entries)</span>
                            </div>
                            <div className="text-right">
                              <span className="font-mono text-sm font-bold text-profit">${data.total.toFixed(2)}</span>
                              <span className="text-[10px] text-muted-foreground ml-2">
                                {filteredTotalIncome > 0 ? ((data.total / filteredTotalIncome) * 100).toFixed(1) : '0'}%
                              </span>
                            </div>
                          </div>
                        ));
                    })()}
                    <div className="flex justify-between pt-2 border-t border-border text-sm font-bold">
                      <span className="text-foreground">Total</span>
                      <span className="font-mono text-profit">${filteredTotalIncome.toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {expandedSummary === 'paid' && (
              <div className="bg-card border border-primary/30 rounded-xl p-4 animate-fade-in">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-primary" /> Payments Breakdown (USD)
                  </h4>
                  <div className="flex gap-1">
                    {(['all', 'monthly', 'quarterly', 'yearly'] as const).map(p => (
                      <button key={p} onClick={(e) => { e.stopPropagation(); setPaymentPeriod(p); }}
                        className={cn("px-2 py-1 rounded-lg text-[10px] font-medium transition-colors",
                          paymentPeriod === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}>
                        {p === 'all' ? 'All' : p.charAt(0).toUpperCase() + p.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                {filteredPayments.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No payments for this period</p>
                ) : (
                  <div className="space-y-1.5">
                    {(() => {
                      const byType: Record<string, { total: number; count: number }> = {};
                      filteredPayments.forEach(p => {
                        const key = p.payment_type || 'other';
                        if (!byType[key]) byType[key] = { total: 0, count: 0 };
                        byType[key].total += toUsd(p.amount, p.currency);
                        byType[key].count += 1;
                      });
                      return Object.entries(byType)
                        .sort((a, b) => b[1].total - a[1].total)
                        .map(([type, data]) => (
                          <div key={type} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30">
                            <div className="flex items-center gap-2">
                              <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-bold uppercase",
                                type === "one-off" ? "bg-amber-500/20 text-amber-400" : "bg-primary/20 text-primary"
                              )}>{type}</span>
                              <span className="text-[10px] text-muted-foreground">({data.count} payments)</span>
                            </div>
                            <span className="font-mono text-sm font-bold text-foreground">${data.total.toFixed(2)}</span>
                          </div>
                        ));
                    })()}
                    <div className="flex justify-between pt-2 border-t border-border text-sm font-bold">
                      <span className="text-foreground">Total Paid</span>
                      <span className="font-mono text-foreground">${filteredTotalPayments.toFixed(2)}</span>
                    </div>
                    {/* Recent payments list */}
                    <div className="mt-3 pt-3 border-t border-border/50">
                      <p className="text-[10px] text-muted-foreground font-bold uppercase mb-2">Recent Payments</p>
                      {filteredPayments.slice(0, 10).map(p => (
                        <div key={p.id} className="flex items-center justify-between text-xs py-1.5">
                          <span className="text-muted-foreground truncate flex-1">{p.description}</span>
                          <span className="font-mono text-foreground ml-2">-{getCurrencySymbol(p.currency)}{p.amount.toFixed(2)}</span>
                          <span className="text-[10px] text-muted-foreground ml-2">{format(new Date(p.paid_at), "dd MMM")}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );

      case 'actions-forms':
        return (
          <div className="space-y-4">
            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2">
              <button onClick={() => { resetExpenseForm(); setShowExpenseForm(true); }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
                <Plus className="w-4 h-4" /> Add Expense
              </button>
              <button onClick={() => setShowIncomeForm(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors">
                <Plus className="w-4 h-4" /> Record Income
              </button>
              <button onClick={() => setShowOneOffForm(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors">
                <CreditCard className="w-4 h-4" /> One-Off Payment
              </button>
            </div>

            {/* Expense Form */}
            {showExpenseForm && (
              <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-fade-in">
                <h3 className="text-sm font-bold text-foreground">{editingExpense ? "Edit Expense" : "Add Recurring Expense"}</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground">Name</label>
                    <input value={expName} onChange={e => setExpName(e.target.value)} placeholder="e.g. Supabase"
                      className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Amount</label>
                    <div className="flex gap-1 mt-1">
                      <select value={expCurrency} onChange={e => setExpCurrency(e.target.value)}
                        className="w-20 px-2 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                        {ADMIN_CURRENCIES.map(c => <option key={c.value} value={c.value}>{c.value}</option>)}
                      </select>
                      <input type="number" value={expAmount} onChange={e => setExpAmount(e.target.value)} placeholder="25.00"
                        className="flex-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground font-mono" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Category</label>
                    <select value={expCategory} onChange={e => setExpCategory(e.target.value)}
                      className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Frequency</label>
                    <select value={expFrequency} onChange={e => setExpFrequency(e.target.value)}
                      className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                      {FREQUENCIES.map(f => <option key={f} value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Next Payment Date</label>
                    <input type="date" value={expDate} onChange={e => setExpDate(e.target.value)}
                      className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Icon</label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {ICONS.map(i => (
                        <button key={i} onClick={() => setExpIcon(i)}
                          className={cn("w-8 h-8 rounded-lg text-lg flex items-center justify-center border transition-colors",
                            expIcon === i ? "border-primary bg-primary/10" : "border-border hover:border-primary/40")}>
                          {i}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs text-muted-foreground">Notes</label>
                    <input value={expNotes} onChange={e => setExpNotes(e.target.value)} placeholder="Optional notes"
                      className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                  </div>
                  <div className="col-span-2 md:col-span-4">
                    <label className="text-xs text-muted-foreground">Upload Documents (Receipts / Invoices)</label>
                    <input ref={docInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" multiple className="hidden"
                      onChange={e => {
                        if (e.target.files && e.target.files.length > 0) {
                          setExpDocFiles(prev => [...prev, ...Array.from(e.target.files!)]);
                          e.target.value = '';
                        }
                      }} />
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <Button variant="outline" size="sm" className="gap-1.5 text-xs h-[38px]"
                        onClick={() => docInputRef.current?.click()}>
                        <Upload className="w-3.5 h-3.5" />
                        Choose Files
                      </Button>
                      {expDocFiles.map((f, i) => (
                        <span key={i} className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] bg-muted text-foreground border border-border">
                          <FileText className="w-3 h-3" /> {f.name}
                          <button onClick={() => setExpDocFiles(prev => prev.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-red-400">
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                      {editingExpense && Array.isArray(editingExpense.document_urls) && editingExpense.document_urls.length > 0 && (
                        <div className="flex gap-1 flex-wrap">
                          {(editingExpense.document_urls as string[]).map((url, i) => (
                            <Button key={i} variant="ghost" size="sm" className="gap-1 text-xs h-[34px] text-primary"
                              onClick={() => viewDocument(url)}>
                              <Eye className="w-3 h-3" /> Doc {i + 1}
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <AdminAccountPicker value={expPaidFrom} onChange={setExpPaidFrom} />
                <KaleidConfirmCheckbox
                  checked={expKaleidConfirmed}
                  onCheckedChange={(checked) => {
                    setExpKaleidConfirmed(checked);
                    if (checked && !expKaleidConfirmedAt) setExpKaleidConfirmedAt(new Date().toISOString());
                    if (!checked) setExpKaleidConfirmedAt(null);
                  }}
                  confirmedAt={expKaleidConfirmedAt}
                />
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                    <input type="checkbox" checked={expIsRecurring} onChange={e => setExpIsRecurring(e.target.checked)}
                      className="accent-primary" /> Recurring
                  </label>
                </div>
                  </label>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex gap-2">
                    <button onClick={handleSaveExpense} disabled={uploading}
                      className="px-4 py-2 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium disabled:opacity-50">
                      {uploading ? "Saving…" : editingExpense ? "Update" : "Add Expense"}
                    </button>
                    <button onClick={resetExpenseForm}
                      className="px-4 py-2 rounded-lg text-sm bg-muted text-muted-foreground hover:text-foreground transition-colors">
                      Cancel
                    </button>
                  </div>
                  {editingExpense && (
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleToggleLock("admin_expenses", editingExpense.id, editingExpense.locked)}
                        className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors",
                          editingExpense.locked ? "bg-amber-500/10 text-amber-400 hover:bg-amber-500/20" : "bg-muted text-muted-foreground hover:text-foreground")}>
                        {editingExpense.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        {editingExpense.locked ? "Locked" : "Unlocked"}
                      </button>
                      <button onClick={() => { setConfirmPaidExpense(editingExpense); resetExpenseForm(); }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-profit/10 text-profit hover:bg-profit/20 transition-colors">
                        <Check className="w-3.5 h-3.5" /> Confirm Paid
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Income Form */}
            {showIncomeForm && (
              <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-fade-in">
                <h3 className="text-sm font-bold text-foreground">Record Income</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground">Source</label>
                    <select value={incSource} onChange={e => setIncSource(e.target.value)}
                      className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                      <option>Subscription</option><option>Bronze</option><option>Silver</option>
                      <option>Gold</option><option>Platinum</option><option>Referral</option><option>Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Amount</label>
                    <div className="flex gap-1 mt-1">
                      <select value={incCurrency} onChange={e => setIncCurrency(e.target.value)}
                        className="w-20 px-2 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                        {ADMIN_CURRENCIES.map(c => <option key={c.value} value={c.value}>{c.value}</option>)}
                      </select>
                      <input type="number" value={incAmount} onChange={e => setIncAmount(e.target.value)} placeholder="9.99"
                        className="flex-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground font-mono" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Description</label>
                    <input value={incDesc} onChange={e => setIncDesc(e.target.value)} placeholder="User upgrade"
                      className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Date</label>
                    <input type="date" value={incDate} onChange={e => setIncDate(e.target.value)}
                      className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={handleAddIncome}
                    className="px-4 py-2 rounded-lg text-sm bg-emerald-600 text-white hover:bg-emerald-700 transition-colors font-medium">
                    Record Income
                  </button>
                  <button onClick={() => setShowIncomeForm(false)}
                    className="px-4 py-2 rounded-lg text-sm bg-muted text-muted-foreground hover:text-foreground transition-colors">
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* One-Off Payment Form */}
            {showOneOffForm && (
              <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-fade-in">
                <h3 className="text-sm font-bold text-foreground">One-Off Payment</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground">Description</label>
                    <input value={oneOffDesc} onChange={e => setOneOffDesc(e.target.value)} placeholder="e.g. New domain"
                      className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Amount</label>
                    <div className="flex gap-1 mt-1">
                      <select value={oneOffCurrency} onChange={e => setOneOffCurrency(e.target.value)}
                        className="w-20 px-2 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                        {ADMIN_CURRENCIES.map(c => <option key={c.value} value={c.value}>{c.value}</option>)}
                      </select>
                      <input type="number" value={oneOffAmount} onChange={e => setOneOffAmount(e.target.value)} placeholder="50.00"
                        className="flex-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground font-mono" />
                    </div>
                  </div>
                </div>
                <AdminAccountPicker value={oneOffPaidFrom} onChange={setOneOffPaidFrom} />
                <div className="flex gap-2">
                  <button onClick={handleOneOffPayment}
                    className="px-4 py-2 rounded-lg text-sm bg-amber-600 text-white hover:bg-amber-700 transition-colors font-medium">
                    Pay Now
                  </button>
                  <button onClick={() => setShowOneOffForm(false)}
                    className="px-4 py-2 rounded-lg text-sm bg-muted text-muted-foreground hover:text-foreground transition-colors">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        );

      case 'donut-expenses':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Donut Chart */}
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-bold text-foreground">Recurring Expenses by Category</h3>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" className="h-7 text-xs gap-1.5"
                    onClick={() => {
                      const recurring = expenses.filter(e => e.is_recurring);
                      const headers = ['Name', 'Amount', 'Currency', 'Category', 'Frequency', 'Next Payment', 'Notes'];
                      const rows = recurring.map(e => [e.name, e.amount.toFixed(2), e.currency, e.category, e.frequency, e.next_payment_date, e.notes || '']);
                      downloadCSV('recurring-expenses.csv', headers, rows);
                      toast.success('Recurring Expenses CSV downloaded');
                    }}>
                    <Download className="w-3.5 h-3.5" /> CSV
                  </Button>
                  <button onClick={() => setShowCategoryManager(!showCategoryManager)}
                    className="text-xs px-2 py-1 rounded-lg bg-muted text-muted-foreground hover:text-foreground transition-colors">
                    {showCategoryManager ? 'Close' : '⚙️ Manage'}
                  </button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Balance <span className="font-mono font-bold text-foreground">${totalMonthlyExpenses.toFixed(2)}</span>/mo · {expenses.filter(e => e.is_recurring).length} items
              </p>
              {showCategoryManager && (
                <div className="mb-4 p-3 rounded-lg border border-border bg-muted/30 space-y-3 animate-fade-in">
                  <p className="text-xs font-semibold text-foreground">Manage Categories</p>
                  <div className="flex gap-2">
                    <input value={newCategoryInput} onChange={e => setNewCategoryInput(e.target.value)}
                      placeholder="New category name" onKeyDown={e => { if (e.key === 'Enter' && newCategoryInput.trim()) { addCustomCategory(newCategoryInput); setNewCategoryInput(''); } }}
                      className="flex-1 px-3 py-1.5 text-sm bg-background border border-border rounded-lg text-foreground" />
                    <button onClick={() => { if (newCategoryInput.trim()) { addCustomCategory(newCategoryInput); setNewCategoryInput(''); } }}
                      disabled={!newCategoryInput.trim()}
                      className="px-3 py-1.5 rounded-lg text-xs bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50">
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map(c => {
                      const isCustom = customCategories.includes(c);
                      return (
                        <span key={c} className={cn("inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] border",
                          isCustom ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-muted text-muted-foreground")}>
                          {c}
                          {isCustom && (
                            <button onClick={() => removeCustomCategory(c)} className="hover:text-destructive transition-colors">
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
              {donutData.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No recurring expenses yet</p>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={donutData} cx="50%" cy="50%" innerRadius={55} outerRadius={90}
                        dataKey="value" paddingAngle={2} stroke="none">
                        {donutData.map((d) => (
                          <Cell key={d.name} fill={getCategoryColor(d.name)} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => `$${v.toFixed(2)}/mo`}
                        contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))", fontSize: 12 }}
                        itemStyle={{ color: "hsl(var(--foreground))" }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="grid grid-cols-2 gap-1 mt-2">
                    {donutData.map((d) => (
                      <div key={d.name} className="flex items-center gap-2 text-xs">
                        <CategoryColorPicker categoryName={d.name} currentColor={getCategoryColor(d.name)} onColorChange={() => fetchAll()} />
                        <span className="text-muted-foreground truncate">{d.name}</span>
                        <span className="ml-auto font-mono text-foreground">${d.value.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Expenses List */}
            <div className="bg-card border border-border rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <h3 className="text-sm font-bold text-foreground">All Expenses</h3>
                <div className="flex items-center gap-2">
                  <BudgetDuplicateChecker expenses={expenses} payments={payments} onRefresh={fetchAll} />
                  <Button variant="ghost" size="sm" className="h-7 text-xs gap-1.5"
                    onClick={() => {
                      const headers = ['Name', 'Amount', 'Currency', 'Category', 'Frequency', 'Recurring', 'Next Payment', 'Notes'];
                      const rows = expenses.map(e => [e.name, e.amount.toFixed(2), e.currency, e.category, e.frequency, e.is_recurring ? 'Yes' : 'No', e.next_payment_date, e.notes || '']);
                      downloadCSV('all-expenses.csv', headers, rows);
                      toast.success('All Expenses CSV downloaded');
                    }}>
                    <Download className="w-3.5 h-3.5" /> CSV
                  </Button>
                </div>
              </div>
              <div className="relative mb-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input value={expenseSearch} onChange={e => setExpenseSearch(e.target.value)} placeholder="Search expenses…"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground placeholder:text-muted-foreground" />
              </div>
              <div className="flex flex-wrap gap-1 mb-2">
                <button onClick={() => setExpenseCategoryFilter("all")}
                  className={cn("px-2 py-1 rounded-full text-[11px] border transition-colors",
                    expenseCategoryFilter === "all" ? "border-primary bg-primary/10 text-primary" : "border-border bg-muted text-muted-foreground hover:text-foreground")}>
                  All
                </button>
                {CATEGORIES.map(c => (
                  <button key={c} onClick={() => setExpenseCategoryFilter(c)}
                    className={cn("px-2 py-1 rounded-full text-[11px] border transition-colors",
                      expenseCategoryFilter === c ? "border-primary bg-primary/10 text-primary" : "border-border bg-muted text-muted-foreground hover:text-foreground")}>
                    {c}
                  </button>
                ))}
              </div>
              {(() => {
                const filteredExpenses = expenses.filter(e => {
                  const matchesSearch = !expenseSearch || e.name.toLowerCase().includes(expenseSearch.toLowerCase()) || e.category.toLowerCase().includes(expenseSearch.toLowerCase()) || e.notes?.toLowerCase().includes(expenseSearch.toLowerCase());
                  const matchesCat = expenseCategoryFilter === "all" || e.category === expenseCategoryFilter;
                  return matchesSearch && matchesCat;
                });
                return filteredExpenses.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">{expenses.length === 0 ? "No expenses added" : "No matching expenses"}</p>
                ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                  {filteredExpenses.map(e => {
                    const daysUntil = differenceInDays(new Date(e.next_payment_date), new Date());
                    const overdue = daysUntil < 0;
                    return (
                      <div key={e.id} className={cn(
                        "flex items-center gap-3 p-3 rounded-lg border transition-colors",
                        overdue ? "border-red-500/40 bg-red-500/5" : "border-border hover:border-primary/30"
                      )}>
                        <span className="text-xl">{e.icon}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{e.name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {e.is_recurring ? e.frequency : "One-off"} · {e.category}
                            {e.is_recurring && (
                              <> · Due {format(new Date(e.next_payment_date), "dd MMM yyyy")}
                                {overdue && <span className="text-red-400 font-bold ml-1">OVERDUE</span>}
                              </>
                            )}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-bold text-foreground">{getCurrencySymbol(e.currency)}{e.amount.toFixed(2)}</span>
                        <div className="flex items-center gap-1">
                          {Array.isArray(e.document_urls) && e.document_urls.length > 0 && (
                            <button onClick={() => viewDocument((e.document_urls as string[])[0])} title="View Documents"
                              className="p-1.5 rounded-lg hover:bg-primary/20 text-primary transition-colors">
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button onClick={() => handleToggleLock("admin_expenses", e.id, e.locked)} title={e.locked ? "Unlock" : "Lock"}
                            className={cn("p-1.5 rounded-lg transition-colors", e.locked ? "text-amber-400 hover:bg-amber-500/20" : "text-muted-foreground hover:bg-muted")}>
                            {e.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                          </button>
                          {!e.locked && (
                            <button onClick={() => setConfirmPaidExpense(e)} title="Confirm Paid"
                              className="p-1.5 rounded-lg hover:bg-profit/20 text-profit transition-colors">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {!e.locked && (
                            <button onClick={() => startEditExpense(e)} title="Edit"
                              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {!e.locked && (
                            <button onClick={() => handleDeleteExpense(e.id)} title="Delete"
                              className="p-1.5 rounded-lg hover:bg-red-500/20 text-muted-foreground hover:text-red-400 transition-colors">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                );
              })()}
            </div>
          </div>
        );

      case 'dev-expenses':
        return <DevExpensesSection onSync={fetchAll} />;

      case 'marketing-expenses':
        return <MarketingExpensesSection onSync={fetchAll} />;

      // business-expenses removed

      case 'income-payments':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Income History */}
            <div className="bg-card border border-border rounded-xl p-4">
              <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-profit" /> Recent Income
              </h3>
              {incomes.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No income recorded</p>
              ) : (
                <div className="space-y-2 max-h-[250px] overflow-y-auto">
                  {incomes.slice(0, 20).map(inc => (
                    <div key={inc.id} className={cn("flex items-center justify-between text-sm p-2 rounded-lg hover:bg-muted/30", inc.confirmed && "opacity-70")}>
                      <div className="flex items-center gap-2">
                        <button onClick={() => handleToggleConfirmed("admin_income", inc.id, inc.confirmed)} title={inc.confirmed ? "Unconfirm" : "Confirm"}
                          className={cn("p-1 rounded transition-colors", inc.confirmed ? "text-amber-400" : "text-muted-foreground hover:text-amber-400")}>
                          <Star className={cn("w-3 h-3", inc.confirmed && "fill-amber-400")} />
                        </button>
                        <button onClick={() => handleToggleLock("admin_income", inc.id, inc.locked)} title={inc.locked ? "Unlock" : "Lock"}
                          className={cn("p-1 rounded transition-colors", inc.locked ? "text-amber-400" : "text-muted-foreground hover:text-foreground")}>
                          {inc.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                        </button>
                        <div className="flex items-center gap-1.5">
                          <span className={cn("text-foreground font-medium", inc.confirmed && "line-through text-muted-foreground")}>{inc.source}</span>
                          {inc.description && <span className="text-muted-foreground ml-2">— {inc.description}</span>}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-mono text-profit font-bold">+{getCurrencySymbol(inc.currency)}{inc.amount.toFixed(2)}</span>
                        <p className="text-[10px] text-muted-foreground">{format(new Date(inc.received_at), "dd MMM yyyy")}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payment History */}
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-primary" /> Payment History
                </h3>
                <BudgetDuplicateChecker expenses={[]} payments={payments} onRefresh={fetchAll} />
              </div>
              {payments.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No payments yet</p>
              ) : (
                <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                  {payments.slice(0, 30).map(p => (
                    <div key={p.id} className="flex items-center justify-between text-sm px-3 py-2 rounded-lg hover:bg-muted/30 border border-border/50">
                      <div className="flex items-center gap-3">
                        <div className="text-[10px] text-muted-foreground text-center leading-tight min-w-[52px]">
                          <div className="font-semibold text-foreground">{format(new Date(p.paid_at), "dd MMM")}</div>
                          <div>{format(new Date(p.paid_at), "yyyy")}</div>
                          <div>{format(new Date(p.paid_at), "HH:mm")}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => handleToggleLock("admin_payments", p.id, p.locked)} title={p.locked ? "Unlock" : "Lock"}
                            className={cn("p-1 rounded transition-colors", p.locked ? "text-amber-400 hover:text-foreground" : "text-muted-foreground hover:text-amber-400")}>
                            {p.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                          </button>
                          <button onClick={() => !p.locked && setEditingPayment(p)} title={p.locked ? "Unlock to edit" : "Edit"}
                            className={cn("p-1 rounded transition-colors", p.locked ? "text-muted-foreground/30 cursor-not-allowed" : "text-muted-foreground hover:text-primary")}>
                            <Edit2 className="w-3 h-3" />
                          </button>
                        </div>
                        <div>
                          <span className="text-foreground font-medium">{p.description}</span>
                          <span className={cn("ml-2 text-[10px] px-1.5 py-0.5 rounded-full",
                            p.payment_type === "one-off" ? "bg-amber-500/20 text-amber-400" : "bg-primary/20 text-primary"
                          )}>
                            {p.payment_type}
                          </span>
                          {(p as any).invoice_number && <span className="ml-1.5 text-[10px] text-muted-foreground">INV #{(p as any).invoice_number}</span>}
                          {(p as any).receipt_number && <span className="ml-1.5 text-[10px] text-muted-foreground">REC #{(p as any).receipt_number}</span>}
                          {(p as any).receipt_url && <FileText className="inline w-3 h-3 ml-1 text-primary" />}
                          {p.confirmed && <Check className="inline w-3 h-3 ml-1 text-profit" />}
                        </div>
                      </div>
                      <span className="font-mono text-red-400 font-bold whitespace-nowrap">-{getCurrencySymbol(p.currency)}{p.amount.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
              {editingPayment && (
                <PaymentEditDialog
                  open={!!editingPayment}
                  onOpenChange={open => { if (!open) setEditingPayment(null); }}
                  payment={editingPayment}
                  currencies={ADMIN_CURRENCIES}
                  onSaved={fetchAll}
                />
              )}
          </div>
        );

      case 'income-analytics':
        return users.length > 0 ? (
          <BudgetIncomeAnalytics users={users} referralCodes={[]} referralSignups={[]} />
        ) : null;

      default:
        return null;
    }
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex justify-end">
          <ReorderToggle isReordering={isReordering} onToggle={() => setIsReordering(!isReordering)} onReset={resetOrder} />
        </div>
        {order.map((sectionId, idx) => {
          const content = renderBudgetSection(sectionId);
          if (!content) return null;
          return (
            <div key={sectionId} className="flex items-start">
              {isReordering && (
                <WidgetReorderControls id={sectionId} isFirst={idx === 0} isLast={idx === order.length - 1} onMoveUp={moveUp} onMoveDown={moveDown} />
              )}
              <div className="flex-1">{content}</div>
            </div>
          );
        })}
      </div>
      <ConfirmPaidDialog
        open={!!confirmPaidExpense}
        onOpenChange={(open) => { if (!open) setConfirmPaidExpense(null); }}
        expense={confirmPaidExpense}
        currencySymbol={confirmPaidExpense ? getCurrencySymbol(confirmPaidExpense.currency) : "$"}
        onConfirm={handleConfirmPaid}
      />
    </>
  );
};

export default AdminBudgetSection;
