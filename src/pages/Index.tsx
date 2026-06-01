import { useState, useEffect, useRef, useCallback } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useTradeData } from "@/hooks/useTradeData";
import { useCategoryTickers } from "@/hooks/useCategoryTickers";
import Sidebar from "@/components/Sidebar";
import DashboardView from "@/components/DashboardView";
import PositionCalculator from "@/components/PositionCalculator";
import MyAccounts from "@/components/MyAccounts";
import RiskRewardCalculator from "@/components/RiskRewardCalculator";
import TradeJournal from "@/components/TradeJournal";
import DCACalculator from "@/components/DCACalculator";
import AccountSettings from "@/components/AccountSettings";
import AccountSwitcher from "@/components/AccountSwitcher";
import PasswordChangeReminder from "@/components/PasswordChangeReminder";
import MyGoals from "@/components/MyGoals";
import MyStrategies from "@/components/MyStrategies";
import BudgetView from "@/components/budget/BudgetView";
import SomethingNotWorking from "@/components/contact-admin/SomethingNotWorking";
import FeatureSuggestions from "@/components/contact-admin/FeatureSuggestions";
import BecomeReferrer from "@/components/contact-admin/BecomeReferrer";
import ContactOther from "@/components/contact-admin/ContactOther";
import FAQPage from "@/components/FAQPage";
import ComingSoonPage from "@/components/ComingSoonPage";
import SubscribeNowPage from "@/components/SubscribeNowPage";
import QuickAddTransaction from "@/components/QuickAddTransaction";
import WelcomePage from "@/components/WelcomePage";
import MySupplements from "@/components/health/MySupplements";
import MyMedications from "@/components/health/MyMedications";
import { BalanceVisibilityProvider } from "@/context/BalanceVisibilityContext";
import { AvatarContext, useAvatarProvider } from "@/hooks/useAvatar";
import { useSectionAccess } from "@/hooks/useSectionAccess";
import PremiumUpgradeDialog from "@/components/PremiumUpgradeDialog";
import { trackPageView, trackClick } from "@/lib/activityTracker";

const LockedView = ({ label, requiredTier }: { label: string; requiredTier?: string }) => {
  const [showUpgrade, setShowUpgrade] = useState(false);
  return (
    <div className="flex flex-col items-center justify-center py-20 space-y-4">
      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      </div>
      <h2 className="text-xl font-bold text-foreground">🔒 {requiredTier || 'Premium'} Feature</h2>
      <p className="text-muted-foreground text-center max-w-md">{label} — Upgrade to {requiredTier || 'a paid plan'} to access this section</p>
      <button
        onClick={() => setShowUpgrade(true)}
        className="mt-2 px-6 py-2.5 rounded-lg bg-gradient-to-r from-yellow-500 to-amber-600 text-white font-semibold shadow-lg shadow-amber-500/25 hover:from-yellow-400 hover:to-amber-500 transition-all"
      >
        ✨ View Plans
      </button>
      <PremiumUpgradeDialog open={showUpgrade} onOpenChange={setShowUpgrade} lockedLabel={label} requiredTier={requiredTier} />
    </div>
  );
};

export interface Trade {
  id: number;
  pair: string;
  direction: "Long" | "Short";
  entry: string;
  exit: string;
  pnl: string;
  notes: string;
  date: string;
  time: string;
  category: string;
  dbId?: string;
  stopLoss?: string;
  commission?: string;
  commissionType?: 'dollar' | 'percent';
  isOption?: boolean;
  optionStrategy?: string;
  tradeType?: string;
  callPut?: string;
  expiryDate?: string;
  strike1?: string;
  strike2?: string;
  maxProfit?: string;
  maxLoss?: string;
  tradeStatus?: string;
  emotionalState?: string;
  selfReflection?: string;
  isStaking?: boolean;
  stakingDate?: string;
  stakingType?: string;
  stakingAmount?: string;
  stakingApr?: string;
  stakingReturns?: string;
  stakingReturnsType?: string;
}

export interface CapitalAdjustment {
  id: number;
  type: "deposit" | "withdrawal";
  amount: number;
  date: string;
  dbId?: string;
  userEmail?: string;
}

export type AddCapitalAdjustmentFn = (type: "deposit" | "withdrawal", amount: number, customDate?: string, memberEmail?: string) => void;

const Index = () => {
  const { user, loading: authLoading } = useAuth();
  const {
    accounts, activeAccountId, activeAccount, setActiveAccountId,
    addAccount, renameAccount, deleteAccount,
    trades, capitalAdjustments, initialCapital, isLocked,
    loading: dataLoading, setInitialCapital, setIsLocked,
    addCapitalAdjustment, updateCapitalAdjustment, deleteCapitalAdjustment,
    addTrade, updateTrade, deleteTrade,
    fetchAllAccountsData, fetchAllAdjustments,
  } = useTradeData();
  const { tickers: categoryTickers, addTicker, removeTicker, getTickersForCategory } = useCategoryTickers(activeAccountId);
  // Persist the active tab so switching browser tabs (which can trigger an
  // auth token refresh and component remount) does not reset the view to the dashboard.
  const getInitialActiveTab = (): string => {
    try {
      return sessionStorage.getItem("activeTab") || "dashboard";
    } catch {
      try {
        return localStorage.getItem("activeTab") || "dashboard";
      } catch {
        return "dashboard";
      }
    }
  };
  const [activeTab, setActiveTab] = useState<string>(getInitialActiveTab);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem("activeTab", activeTab);
    } catch {
      try {
        localStorage.setItem("activeTab", activeTab);
      } catch {
        // storage unavailable — silently skip
      }
    }
  }, [activeTab]);

  // Track tab/section changes
  useEffect(() => {
    if (user && activeTab) {
      trackPageView(activeTab);
    }
  }, [activeTab, user]);
  const [triggerNewAccount, setTriggerNewAccount] = useState(false);
  const [profileDefaultCurrency, setProfileDefaultCurrency] = useState("USD");
  const avatarCtx = useAvatarProvider();
  const { canAccess, isPremium, tier, requiredTierLabel } = useSectionAccess();

  // Check if user needs onboarding
  useEffect(() => {
    if (!user) return;
    const checkOnboarding = async () => {
      const skipped = localStorage.getItem(`onboarding_skipped_${user.id}`);
      if (skipped) {
        setOnboardingChecked(true);
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("user_id", user.id)
        .maybeSingle();
      const profileDone = !!(profile?.display_name);
      setHasProfile(profileDone);
      // accounts come from useTradeData — check after data loads
    };
    checkOnboarding();
  }, [user]);

  // After data loads, finalize onboarding check
  useEffect(() => {
    if (!user || dataLoading || onboardingChecked) return;
    const skipped = localStorage.getItem(`onboarding_skipped_${user.id}`);
    if (skipped) {
      setOnboardingChecked(true);
      return;
    }
    const setupComplete = hasProfile && accounts.length > 0;
    if (setupComplete) {
      setOnboardingChecked(true);
    } else {
      setShowOnboarding(true);
      setOnboardingChecked(true);
    }
  }, [user, dataLoading, accounts, hasProfile, onboardingChecked]);

  const handleSkipOnboarding = useCallback(() => {
    if (user) localStorage.setItem(`onboarding_skipped_${user.id}`, "true");
    setShowOnboarding(false);
  }, [user]);

  const handleGoToAccountManagement = useCallback(() => {
    setShowOnboarding(false);
    if (user) localStorage.setItem(`onboarding_skipped_${user.id}`, "true");
    setActiveTab("position");
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const loadCurrency = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("default_currency")
        .eq("user_id", user.id)
        .single();
      if (data && (data as any).default_currency) {
        setProfileDefaultCurrency((data as any).default_currency);
      }
    };
    loadCurrency();
  }, [user]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (showOnboarding) {
    return (
      <WelcomePage
        onGoToAccountManagement={handleGoToAccountManagement}
        onSkip={handleSkipOnboarding}
        hasProfile={hasProfile}
        hasAccounts={accounts.length > 0}
      />
    );
  }

  const totalPnl = trades.reduce((sum, t) => {
    const val = parseFloat(t.pnl.replace(/[^0-9.\-]/g, "")) || 0;
    return sum + val;
  }, 0);

  const totalCommissions = trades.reduce((sum, t) => {
    const commVal = parseFloat(t.commission || "0") || 0;
    if (t.commissionType === "percent") {
      const pnl = Math.abs(parseFloat(t.pnl.replace(/[^0-9.\-]/g, "")) || 0);
      return sum + (pnl * commVal / 100);
    }
    return sum + commVal;
  }, 0);

  const totalAdjustments = capitalAdjustments.reduce((sum, a) => {
    return sum + (a.type === "deposit" ? a.amount : -a.amount);
  }, 0);

  const currentAccountSize = initialCapital + totalAdjustments + totalPnl - totalCommissions;

  const gated = (sectionKey: string, label: string, content: React.ReactNode) => {
    if (!canAccess(sectionKey)) return <LockedView label={label} requiredTier={requiredTierLabel(sectionKey)} />;
    return content;
  };

  const renderView = () => {
    if (activeTab === "position") return null;
    switch (activeTab) {
      case "dashboard": return gated("dashboard", "Dashboard", <DashboardView accountBalance={currentAccountSize} trades={trades} accounts={accounts} capitalAdjustments={capitalAdjustments} fetchAllAccountsData={fetchAllAccountsData} fetchAllAdjustments={fetchAllAdjustments} onSelectAccount={setActiveAccountId} activeAccountId={activeAccountId} onNavigateToJournal={() => setActiveTab("journal")} defaultCurrency={profileDefaultCurrency} />);
      case "myaccounts":
      case "capital":
         return gated("myaccounts", "My Accounts", (
          <MyAccounts
            accountSize={currentAccountSize} initialCapital={initialCapital}
            capitalAdjustments={capitalAdjustments} addCapitalAdjustment={addCapitalAdjustment}
            updateCapitalAdjustment={updateCapitalAdjustment} deleteCapitalAdjustment={deleteCapitalAdjustment}
            totalPnl={totalPnl} totalAdjustments={totalAdjustments}
            accounts={accounts} activeAccountId={activeAccountId}
            onSelectAccount={setActiveAccountId} onRenameAccount={renameAccount}
            onDeleteAccount={deleteAccount} fetchAllAccountsData={fetchAllAccountsData}
            fetchAllAdjustments={fetchAllAdjustments} autoShowCapital={activeTab === "capital"}
            defaultCurrency={profileDefaultCurrency}
          />
        ));
      case "riskreward": return gated("riskreward", "Calculators", <RiskRewardCalculator accountSize={currentAccountSize} activeAccountCurrency={activeAccount?.currency || profileDefaultCurrency} />);
      case "journal": return gated("journal", "Trade Journal", <TradeJournal trades={trades} addTrade={addTrade} updateTrade={updateTrade} deleteTrade={deleteTrade} categoryTickers={categoryTickers} addTicker={addTicker} removeTicker={removeTicker} getTickersForCategory={getTickersForCategory} currentBalance={currentAccountSize} accounts={accounts} activeAccountId={activeAccountId} onSelectAccount={setActiveAccountId} defaultCurrency={profileDefaultCurrency} />);
      case "dca": return gated("dca", "DCA", <DCACalculator addTrade={addTrade} categoryTickers={categoryTickers} getTickersForCategory={getTickersForCategory} currentBalance={currentAccountSize} addTicker={addTicker} defaultCurrency={profileDefaultCurrency} />);
      case "converter": return gated("riskreward", "Calculators", <RiskRewardCalculator accountSize={currentAccountSize} activeAccountCurrency={activeAccount?.currency || profileDefaultCurrency} />);
      case "goals": return gated("goals", "My Goals", <MyGoals defaultCurrency={activeAccount?.currency || profileDefaultCurrency} />);
      case "settings": return <AccountSettings onDefaultCurrencyChange={setProfileDefaultCurrency} />;
      case "strategies": return gated("strategies", "Create Strategies", <MyStrategies onStrategySaved={() => {}} />);
      case "mystrategies": return gated("strategies", "Create Strategies", <MyStrategies onStrategySaved={() => {}} />);
      case "firemeup": return gated("firemeup", "Fire Me Up Goals", <div className="p-6"><h2 className="text-xl font-bold text-foreground">Fire Me Up Goals</h2><p className="text-muted-foreground mt-2">Coming soon...</p></div>);
      case "healthgoals": return gated("healthgoals", "My Health Goals", <MyGoals defaultCurrency={activeAccount?.currency || profileDefaultCurrency} context="health" />);
      case "health-supplements": return gated("healthgoals", "My Supplements", <MySupplements />);
      case "health-medications": return gated("healthgoals", "My Medications", <MyMedications />);
      case "contact-bug": return <SomethingNotWorking />;
      case "contact-suggestions": return gated("contact-suggestions", "Feature Suggestions", <FeatureSuggestions />);
      case "contact-referrer": return gated("contact-referrer", "Become a Referrer", <BecomeReferrer />);
      case "contact-other": return gated("contact-other", "Other Enquiry", <ContactOther />);
      case "faq": return <FAQPage />;
      case "coming-soon": return <ComingSoonPage />;
      case "subscribe": return <SubscribeNowPage />;
      case "budget-setup": return gated("budget-setup", "Budget Setup", <BudgetView initialTab="setup" onNavigate={setActiveTab} />);
      case "budget-myaccounts": return gated("budget-myaccounts", "Budget Accounts", <BudgetView initialTab="my-accounts" />);
      case "budget-dashboard": return gated("budget-dashboard", "Budget Dashboard", <BudgetView initialTab="dashboard" />);
      case "budget-budget": return gated("budget-budget", "My Budget", <BudgetView initialTab="budget" onNavigate={setActiveTab} />);
      case "budget-subscriptions": return gated("budget-subscriptions", "Subscriptions", <BudgetView initialTab="subscriptions" />);
      case "budget-calendar": return gated("budget-calendar", "My Calendar", <BudgetView initialTab="calendar" />);
      case "budget-goals": return gated("budget-goals", "Budget Goals", <BudgetView initialTab="goals" />);
      case "budget-debt": return gated("budget-debt", "Debt Snowball", <BudgetView initialTab="debt" />);
      case "budget-future-expenses": return gated("budget-future-expenses", "Future Expenses", <BudgetView initialTab="future-expenses" />);
      case "budget-business-expenses": return gated("budget-business-expenses", "Business Expenses", <BudgetView initialTab="business-expenses" />);
      case "budget-addtx": return gated("budget-addtx", "Add Transaction", <BudgetView initialTab="budget" autoAddTransaction />);
      default:
        if (activeTab.startsWith("budget-account-view:")) {
          const acctId = activeTab.replace("budget-account-view:", "");
          return gated("budget-budget", "Account View", <BudgetView initialTab={`account-view:${acctId}`} onNavigate={setActiveTab} />);
        }
        if (activeTab.startsWith("strategies:")) {
          const stratId = activeTab.split(":")[1];
          return gated("strategies", "Create Strategies", <MyStrategies viewStrategyId={stratId} onStrategySaved={() => {}} />);
        }
        return <DashboardView accountBalance={currentAccountSize} trades={trades} accounts={accounts} capitalAdjustments={capitalAdjustments} fetchAllAccountsData={fetchAllAccountsData} fetchAllAdjustments={fetchAllAdjustments} onSelectAccount={setActiveAccountId} activeAccountId={activeAccountId} onNavigateToJournal={() => setActiveTab("journal")} defaultCurrency={profileDefaultCurrency} />;
    }
  };

  return (
    <AvatarContext.Provider value={avatarCtx}>
    <BalanceVisibilityProvider accountIds={accounts.map(a => a.id)}>
      <div className="flex min-h-screen bg-background">
        <Sidebar activeTab={activeTab} onTabChange={setActiveTab} accounts={accounts} activeAccountId={activeAccountId} onSelectAccount={setActiveAccountId} onNewAccountSetup={() => { setTriggerNewAccount(true); setActiveTab("position"); }} />
        <main className="flex-1 p-4 pt-[4.5rem] lg:pt-8 lg:p-8 overflow-auto">
          {dataLoading ? (
            <div className="flex items-center justify-center h-64">
              <p className="text-muted-foreground">Loading your data...</p>
            </div>
          ) : (
            <div className="space-y-6">
               <PasswordChangeReminder onGoToSettings={() => setActiveTab("settings")} />
               <AccountSwitcher
                 accounts={accounts}
                 activeAccountId={activeAccountId}
                 onSelectAccount={setActiveAccountId}
                 onAddAccount={addAccount}
                 onRenameAccount={renameAccount}
                 onDeleteAccount={deleteAccount}
                 onNavigateToAccountManagement={() => setActiveTab("position")}
                 activeTab={activeTab}
                 onSetInitialCapital={setInitialCapital}
                 onSetIsLocked={setIsLocked}
                 triggerNewAccount={triggerNewAccount}
                 onTriggerNewAccountHandled={() => setTriggerNewAccount(false)}
               />
              {renderView()}
            </div>
          )}
        </main>
      </div>
      <QuickAddTransaction hidden={activeTab.startsWith('budget')} onNavigateToTradeLog={() => setActiveTab("journal")} />
    </BalanceVisibilityProvider>
    </AvatarContext.Provider>
  );
};

export default Index;
