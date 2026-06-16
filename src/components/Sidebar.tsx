import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Calculator, Target, BookOpen, BarChart3, TrendingUp, Menu, X, PanelLeftClose, PanelLeft, LogOut, Layers, ChevronDown, PlusCircle, Wallet, Settings, Trophy, Banknote, PiggyBank, Lightbulb, Lock, LayoutDashboard, PieChart, CalendarClock, Snowflake, Plus, CheckCircle2, Shield, Crown, MessageSquare, AlertTriangle, Users, MessageCircle, HelpCircle, Rocket, CalendarDays, Clock, Sparkles } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { useSectionAccess } from "@/hooks/useSectionAccess";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { TIER_LABELS, TIER_COLORS } from "@/lib/tierConfig";
import NotificationBell from "@/components/NotificationBell";
import UserInbox from "@/components/UserInbox";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useAvatar } from "@/hooks/useAvatar";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import type { TradingAccount } from "@/hooks/useTradeData";

const navItems = [
  { id: "position", label: "Account Management", icon: Calculator, hasSubmenu: true },
  { id: "dashboard", label: "Dashboard", icon: BarChart3 },
  { id: "riskreward", label: "Calculators", icon: Target },
  { id: "journal", label: "Trade Journal", icon: BookOpen },
  { id: "goals", label: "My Goals", icon: Trophy, hasGoalsSubmenu: true },
  { id: "budget", label: "My Budget", icon: PiggyBank, hasBudgetSubmenu: true },
  { id: "faq", label: "FAQs", icon: HelpCircle },
  { id: "contact", label: "Contact Admin", icon: MessageSquare, hasContactSubmenu: true },
  { id: "subscribe", label: "Subscribe Now", icon: Crown },
];

interface StrategyItem {
  id: string;
  name: string;
}

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  accounts?: TradingAccount[];
  activeAccountId?: string | null;
  onSelectAccount?: (id: string) => void;
  onNewAccountSetup?: () => void;
}

const Sidebar = ({ activeTab, onTabChange, accounts = [], activeAccountId, onSelectAccount, onNewAccountSetup }: SidebarProps) => {
  const { user, signOut } = useAuth();
  const { avatarUrl, displayName: avatarDisplayName } = useAvatar();
  const { isAdmin } = useUserRole();
  const { canAccess } = useSectionAccess();
  const { tier } = useSubscriptionTier();

  const getInitials = (name: string) => {
    if (!name) return "👤";
    return name.slice(0, 2).toUpperCase();
  };
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(activeTab === "position" || activeTab === "dca" || activeTab === "myaccounts" || activeTab === "capital" || activeTab === "settings" || activeTab.startsWith("strategies") || activeTab === "mystrategies");
  const [myAccountsOpen, setMyAccountsOpen] = useState(activeTab === "myaccounts" || activeTab === "capital");
  const [goalsOpen, setGoalsOpen] = useState(activeTab === "goals");
  const [contactOpen, setContactOpen] = useState(activeTab.startsWith("contact-") || activeTab === "coming-soon");
  const [budgetOpen, setBudgetOpen] = useState(activeTab.startsWith("budget"));
  const [strategiesOpen, setStrategiesOpen] = useState(activeTab.startsWith("strategies") || activeTab === "mystrategies");
  const [budgetSubOpen, setBudgetSubOpen] = useState(activeTab === "budget-setup" || activeTab === "budget-budget");
  const [savedStrategies, setSavedStrategies] = useState<StrategyItem[]>([]);
  const [budgetSetupComplete, setBudgetSetupComplete] = useState(0); // 0-4 steps

  // Check budget setup completion
  useEffect(() => {
    if (!user) return;
    const checkSetup = async () => {
      const [accRes, peopleRes, incomeRes, typesRes] = await Promise.all([
        supabase.from('budget_bank_accounts').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('budget_people').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('budget_recurring_incomes').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('budget_user_settings').select('account_types').eq('user_id', user.id).maybeSingle(),
      ]);
      let steps = 0;
      if ((accRes.count || 0) > 0) steps++;
      if ((peopleRes.count || 0) > 0) steps++;
      const customTypes = typesRes.data?.account_types;
      if (customTypes && Array.isArray(customTypes) && customTypes.length > 5) steps++; // more than defaults
      if ((incomeRes.count || 0) > 0) steps++;
      setBudgetSetupComplete(steps);
    };
    checkSetup();
  }, [user, activeTab]);

  useEffect(() => {
    if (!user) return;
    loadStrategies();
  }, [user]);

  const loadStrategies = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("strategies")
      .select("id, name")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) setSavedStrategies(data);
  };

  // Refresh strategies when tab changes back to strategies
  useEffect(() => {
    if (activeTab.startsWith("strategies")) {
      loadStrategies();
    }
  }, [activeTab]);

  const handleTabChange = (tab: string) => {
    onTabChange(tab);
    setMobileOpen(false);
  };

  const isStrategiesActive = activeTab.startsWith("strategies") || activeTab === "mystrategies";

  const sidebarContent = (
    <>
      <div className={cn("p-4 border-b border-border", collapsed && "px-2")}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center glow-primary shrink-0">
              <TrendingUp className="w-5 h-5 text-primary" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="font-bold text-lg leading-tight text-white text-center">My Trading Mate</h1>
                <p className="text-[10px] font-semibold text-muted-foreground leading-tight text-center">
                  Transformational Tools For Trading
                </p>
              </div>
            )}
          </div>
          {!collapsed && (
            <div className="flex items-center gap-0.5">
              <UserInbox />
              <NotificationBell />
            </div>
          )}
        </div>
      </div>
      <nav className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
        {navItems.map((item) => (
          <div key={item.id}>
            <button
              onClick={() => {
                if (item.hasSubmenu && !collapsed) {
                  setAccountsOpen((prev) => !prev);
                } else if ((item as any).hasGoalsSubmenu && !collapsed) {
                  setGoalsOpen((prev) => !prev);
                } else if ((item as any).hasBudgetSubmenu && !collapsed) {
                  setBudgetOpen((prev) => !prev);
                } else if ((item as any).hasContactSubmenu && !collapsed) {
                  setContactOpen((prev) => !prev);
                } else {
                  handleTabChange(item.id);
                }
              }}
              title={collapsed ? item.label : undefined}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
                collapsed && "justify-center px-0",
                activeTab === item.id || (item.id === "position" && (activeTab === "dca" || activeTab === "myaccounts" || activeTab === "capital" || activeTab === "settings" || isStrategiesActive)) || (item.id === "goals" && activeTab === "goals") || (item.id === "budget" && activeTab.startsWith("budget")) || (item.id === "contact" && (activeTab.startsWith("contact-") || activeTab === "coming-soon"))
                  ? "bg-primary/10 text-primary glow-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              )}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              {!collapsed && (
                <>
                  <span className="flex-1 text-left">{item.label}</span>
                  {item.hasSubmenu && (
                    <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-200", accountsOpen ? "rotate-180" : "")} />
                  )}
                  {(item as any).hasGoalsSubmenu && (
                    <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-200", goalsOpen ? "rotate-180" : "")} />
                  )}
                  {(item as any).hasBudgetSubmenu && (
                    <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-200", budgetOpen ? "rotate-180" : "")} />
                  )}
                  {(item as any).hasContactSubmenu && (
                    <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-200", contactOpen ? "rotate-180" : "")} />
                  )}
                </>
              )}
            </button>

            {/* Account Management submenu */}
            {item.hasSubmenu && !collapsed && accountsOpen && (
              <div className="ml-5 mt-1 space-y-0.5 border-l-2 border-border pl-3">
                {/* Customise Profile */}
                <button
                  onClick={() => handleTabChange("settings")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "settings" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <Settings className="w-3.5 h-3.5 shrink-0" />
                  <span>Customise Profile</span>
                </button>
                {/* New Account Setup */}
                <button
                  onClick={() => {
                    onNewAccountSetup?.();
                    handleTabChange("position");
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all text-muted-foreground hover:text-foreground hover:bg-accent"
                >
                  <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>New Account Setup</span>
                </button>
                {/* Create Strategies - with submenu */}
                <div>
                  <button
                    onClick={() => {
                      setStrategiesOpen((prev) => !prev);
                      if (!isStrategiesActive) {
                        handleTabChange("strategies");
                      }
                    }}
                    className={cn(
                      "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                      isStrategiesActive ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                    )}
                  >
                    <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                    <span className="flex-1 text-left">Create Strategies</span>
                  </button>
                </div>
                {/* My Accounts - with submenu */}
                <div>
                  <button
                    onClick={() => {
                      setMyAccountsOpen((prev) => !prev);
                      if (activeTab !== "myaccounts" && activeTab !== "capital") {
                        handleTabChange("myaccounts");
                      }
                    }}
                    className={cn(
                      "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                      activeTab === "myaccounts" || activeTab === "capital" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                    )}
                  >
                    <Wallet className="w-3.5 h-3.5 shrink-0" />
                    <span className="flex-1 text-left">My Accounts</span>
                    <ChevronDown className={cn("w-3 h-3 transition-transform duration-200", myAccountsOpen ? "rotate-180" : "")} />
                  </button>
                  {myAccountsOpen && (
                    <div className="ml-4 mt-0.5 space-y-0.5 border-l-2 border-border pl-3">
                      <button
                        onClick={() => handleTabChange("capital")}
                        className={cn(
                          "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                          activeTab === "capital" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                        )}
                      >
                        <Banknote className="w-3.5 h-3.5 shrink-0" />
                        <span>Capital Management</span>
                      </button>
                    </div>
                  )}
                </div>
                {/* DCA */}
                <button
                  onClick={() => handleTabChange("dca")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "dca" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>DCA</span>
                </button>
              </div>
            )}

            {/* Goals submenu */}
            {(item as any).hasGoalsSubmenu && !collapsed && goalsOpen && (
              <div className="ml-5 mt-1 space-y-0.5 border-l-2 border-border pl-3">
                <button
                  onClick={() => handleTabChange("goals")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "goals" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <Trophy className="w-3.5 h-3.5 shrink-0" />
                  <span>My Goals</span>
                </button>
                {isAdmin && (
                  <>
                    <button
                      onClick={() => handleTabChange("healthgoals")}
                      className={cn(
                        "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                        activeTab === "healthgoals" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                      )}
                    >
                      <Target className="w-3.5 h-3.5 shrink-0" />
                      <span className="flex-1 text-left">My Health</span>
                      <span className="text-amber-500" title="Admin only"><Shield className="w-3 h-3 shrink-0" /></span>
                    </button>
                    <button
                      onClick={() => handleTabChange("health-supplements")}
                      className={cn(
                        "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all ml-3",
                        activeTab === "health-supplements" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                      )}
                    >
                      <span className="w-3.5 h-3.5 shrink-0 text-center">💊</span>
                      <span className="flex-1 text-left">My Supplements</span>
                      <span className="text-amber-500" title="Admin only"><Shield className="w-3 h-3 shrink-0" /></span>
                    </button>
                    <button
                      onClick={() => handleTabChange("health-medications")}
                      className={cn(
                        "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all ml-3",
                        activeTab === "health-medications" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                      )}
                    >
                      <span className="w-3.5 h-3.5 shrink-0 text-center">💊</span>
                      <span className="flex-1 text-left">My Medications</span>
                      <span className="text-amber-500" title="Admin only"><Shield className="w-3 h-3 shrink-0" /></span>
                    </button>
                    <button
                      onClick={() => handleTabChange("firemeup")}
                      className={cn(
                        "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                        activeTab === "firemeup" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                      )}
                    >
                      <Rocket className="w-3.5 h-3.5 shrink-0" />
                      <span className="flex-1 text-left">Fire Me Up Goals</span>
                      <span className="text-amber-500" title="Admin only"><Shield className="w-3 h-3 shrink-0" /></span>
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Contact Admin submenu */}
            {(item as any).hasContactSubmenu && !collapsed && contactOpen && (
              <div className="ml-5 mt-1 space-y-0.5 border-l-2 border-border pl-3">
                <button
                  onClick={() => handleTabChange("contact-bug")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "contact-bug" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Something Isn't Working</span>
                </button>
                <button
                  onClick={() => handleTabChange("contact-suggestions")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "contact-suggestions" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                  <span className="flex-1 text-left">Feature Suggestions</span>
                  {!canAccess("contact-suggestions") && <Lock className="w-3 h-3 shrink-0 text-muted-foreground" />}
                </button>
                <button
                  onClick={() => handleTabChange("contact-referrer")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "contact-referrer" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span className="flex-1 text-left">Become a Referrer</span>
                  {!canAccess("contact-referrer") && <Lock className="w-3 h-3 shrink-0 text-muted-foreground" />}
                </button>
                <button
                  onClick={() => handleTabChange("contact-other")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "contact-other" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="flex-1 text-left">Other</span>
                  {!canAccess("contact-other") && <Lock className="w-3 h-3 shrink-0 text-muted-foreground" />}
                </button>
                <button
                  onClick={() => handleTabChange("coming-soon")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "coming-soon" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <Rocket className="w-3.5 h-3.5 shrink-0" />
                  <span className="flex-1 text-left">Coming Soon</span>
                </button>
              </div>
            )}

            {/* Budget submenu */}
            {(item as any).hasBudgetSubmenu && !collapsed && budgetOpen && (
              <div className="ml-5 mt-1 space-y-0.5 border-l-2 border-border pl-3">
                <button
                  onClick={() => handleTabChange("budget-dashboard")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "budget-dashboard" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                  <span>Dashboard</span>
                </button>
                <div>
                  <button
                    onClick={() => {
                      setBudgetSubOpen((prev) => !prev);
                      if (activeTab !== "budget-budget" && activeTab !== "budget-setup") {
                        handleTabChange("budget-budget");
                      }
                    }}
                    className={cn(
                      "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                      activeTab === "budget-budget" || activeTab === "budget-setup" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                    )}
                  >
                    <PieChart className="w-3.5 h-3.5 shrink-0" />
                    <span className="flex-1 text-left">My Budget</span>
                    <ChevronDown className={cn("w-3 h-3 transition-transform duration-200", budgetSubOpen ? "rotate-180" : "")} />
                  </button>
                  {budgetSubOpen && (
                    <div className="ml-4 mt-0.5 space-y-0.5 border-l-2 border-border pl-3">
                      <button
                        onClick={() => handleTabChange("budget-setup")}
                        className={cn(
                          "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                          activeTab === "budget-setup" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                        )}
                      >
                        {budgetSetupComplete >= 4 ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-profit" />
                        ) : (
                          <Settings className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="flex-1 text-left">My Budget Setup</span>
                        <span className={cn(
                          "text-[10px] font-bold px-1.5 py-0.5 rounded-full",
                          budgetSetupComplete >= 4
                            ? "bg-profit/20 text-profit"
                            : "bg-primary/20 text-primary"
                        )}>
                          {budgetSetupComplete}/4
                        </span>
                      </button>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => handleTabChange("budget-subscriptions")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "budget-subscriptions" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                  <span>Recurring Payments</span>
                </button>
                <button
                  onClick={() => handleTabChange("budget-calendar")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "budget-calendar" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                  <span>My Calendar</span>
                </button>
                {isAdmin && (
                  <>
                    <button
                      onClick={() => handleTabChange("budget-future-expenses")}
                      className={cn(
                        "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                        activeTab === "budget-future-expenses" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                      )}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span className="flex-1 text-left">Future Expenses</span>
                      <span className="text-amber-500" title="Admin only"><Shield className="w-3 h-3 shrink-0" /></span>
                    </button>
                    <button
                      onClick={() => handleTabChange("budget-business-expenses")}
                      className={cn(
                        "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                        activeTab === "budget-business-expenses" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                      )}
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span className="flex-1 text-left">Business Expenses</span>
                      <span className="text-amber-500" title="Admin only"><Shield className="w-3 h-3 shrink-0" /></span>
                    </button>
                  </>
                )}
                <button
                  onClick={() => handleTabChange("budget-goals")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "budget-goals" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <Target className="w-3.5 h-3.5 shrink-0" />
                  <span>My Goals</span>
                </button>
                <button
                  onClick={() => handleTabChange("budget-debt")}
                  className={cn(
                    "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all",
                    activeTab === "budget-debt" ? "text-primary bg-primary/5" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <Snowflake className="w-3.5 h-3.5 shrink-0" />
                  <span>Debt Snowball</span>
                </button>
              </div>
            )}
          </div>
        ))}
      </nav>
      <div className={cn("shrink-0 p-4 border-t border-border space-y-2", collapsed && "p-2")}>
        {/* User avatar */}
        <div className={cn("flex items-center gap-2 px-2 py-1", collapsed && "justify-center px-0")}>
          <Avatar className={cn("shrink-0 border border-primary/20", collapsed ? "h-8 w-8" : "h-8 w-8")}>
            {avatarUrl ? <AvatarImage src={avatarUrl} alt="Profile" /> : null}
            <AvatarFallback className="text-xs font-bold bg-primary/10 text-primary">
              {getInitials(avatarDisplayName)}
            </AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              {avatarDisplayName && (
                <span className="text-xs font-medium text-foreground truncate block">{avatarDisplayName}</span>
              )}
              {tier !== 'free' && (
                <span className={cn("text-[10px] font-bold uppercase flex items-center gap-1", TIER_COLORS[tier])}>
                  <Crown className="w-3 h-3" />
                  {TIER_LABELS[tier]}
                </span>
              )}
            </div>
          )}
        </div>
        {!collapsed && isAdmin && (
          <Link
            to="/admin"
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-primary hover:bg-primary/10 transition-colors font-medium"
          >
            <Shield className="w-4 h-4 shrink-0" />
            Admin Dashboard
          </Link>
        )}
        <button
          onClick={signOut}
          title={collapsed ? "Sign Out" : undefined}
          className={cn(
            "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-loss hover:bg-loss/10 transition-colors",
            collapsed && "justify-center px-0"
          )}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && "Sign Out"}
        </button>
        {!collapsed && <p className="text-xs text-muted-foreground text-center mt-2">v1.0 • My Trading Mate</p>}
      </div>
    </>
  );

  return (
    <>
      {/* Mobile header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14 bg-card border-b border-border flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <button onClick={() => setMobileOpen(true)} className="text-muted-foreground hover:text-foreground transition-colors">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <Avatar className="h-7 w-7 border border-primary/20">
              {avatarUrl ? <AvatarImage src={avatarUrl} alt="Profile" /> : null}
              <AvatarFallback className="text-[10px] font-bold bg-primary/10 text-primary">
                {getInitials(avatarDisplayName)}
              </AvatarFallback>
            </Avatar>
            <span className="font-bold text-foreground">My Trading Mate</span>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <UserInbox />
          <NotificationBell />
        </div>
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-64 bg-card border-r border-border flex flex-col animate-slide-up">
            <div className="flex justify-end p-2">
              <button onClick={() => setMobileOpen(false)} className="text-muted-foreground hover:text-foreground p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col h-screen sticky top-0 border-r border-border bg-card transition-all duration-300",
          collapsed ? "w-16" : "w-60"
        )}
      >
        <div className="flex justify-end p-2">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="text-muted-foreground hover:text-foreground p-1.5 rounded-md hover:bg-accent transition-colors"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>
        {sidebarContent}
      </aside>
    </>
  );
};

export default Sidebar;
