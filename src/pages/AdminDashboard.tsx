import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { Users, TrendingUp, BarChart3, Shield, ArrowLeft, RefreshCw, Search, ChevronDown, BookOpen, Lightbulb, Target, Wallet, Crown, DollarSign, Link2, MessageCircle, LayoutGrid, List, ArrowLeftIcon, UserCheck, Mail, PieChart, Settings, HelpCircle, Rocket, Receipt, CalendarDays, ClipboardList, Megaphone, TrendingDown, Globe, Activity, Palette, UserPlus, Send, FileText, Film, ShoppingCart, CheckCircle, Copy, Pencil, Trash2, Contact, Briefcase } from "lucide-react";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { UserSuspendButton, UserCampaignBadges, AssignCampaignButton, AddUserDialog } from "@/components/admin/AdminUserManagement";
import { AdminPasswordReset } from "@/components/admin/AdminPasswordReset";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import AdminCardColorPicker from "@/components/admin/AdminCardColorPicker";
import { cn } from "@/lib/utils";
import AnalyticsCharts from "@/components/admin/AnalyticsCharts";
import SectionControlCard from "@/components/admin/SectionControlCard";
import { TIER_LABELS, TIER_COLORS, type SubscriptionTier } from "@/lib/tierConfig";
import { useWidgetOrder } from "@/hooks/useWidgetOrder";
import { ReorderToggle, WidgetReorderControls } from "@/components/WidgetReorderControls";
import RevenueSection from "@/components/admin/RevenueSection";
import ReferralSection from "@/components/admin/ReferralSection";
import ContactSubmissionsSection from "@/components/admin/ContactSubmissionsSection";

import FAQAdminSection from "@/components/admin/FAQAdminSection";
import ComingSoonAdminSection from "@/components/admin/ComingSoonAdminSection";
import EmailPreferencesSection from "@/components/admin/EmailPreferencesSection";
import AdminBudgetSection from "@/components/admin/AdminBudgetSection";
import AdminCalendarSection from "@/components/admin/AdminCalendarSection";
import AdminTasksSection from "@/components/admin/AdminTasksSection";
import UserBehaviorChart from "@/components/admin/UserBehaviorChart";
import TierMigrationChart from "@/components/admin/TierMigrationChart";
import CampaignsRetentionSection from "@/components/admin/CampaignsRetentionSection";
import FunnelAnalytics from "@/components/admin/FunnelAnalytics";
import FunnelBuilderSection from "@/components/admin/FunnelBuilderSection";
import AdminBusinessGoalsSection from "@/components/admin/AdminBusinessGoalsSection";
import AdminMessaging from "@/components/admin/AdminMessaging";
import UserActivityAnalytics from "@/components/admin/UserActivityAnalytics";
import PageManagerSection from "@/components/admin/PageManagerSection";
import WrittenProcessesSection from "@/components/admin/WrittenProcessesSection";
import AdminReceiptsSection from "@/components/admin/AdminReceiptsSection";
import AdminVideosSection from "@/components/admin/AdminVideosSection";
import FuturePurchasesSection from "@/components/admin/FuturePurchasesSection";
import EmailListsSection from "@/components/admin/EmailListsSection";
import EmailVerificationSection from "@/components/admin/EmailVerificationSection";
import AllEmailCopiesSection from "@/components/admin/AllEmailCopiesSection";
import CreateEmailsSection from "@/components/admin/CreateEmailsSection";
import EmailSupportSection from "@/components/admin/EmailSupportSection";
import AdminContacts from "@/components/admin/AdminContacts";
import MarketingContacts from "@/components/admin/MarketingContacts";
import EmailCTALibrary from "@/components/admin/EmailCTALibrary";
import AdminSurveysSection from "@/components/admin/AdminSurveysSection";
import BlogWriterSection from "@/components/admin/BlogWriterSection";

interface UserRow {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  trades: number;
  accounts: number;
  strategies: number;
  goals: number;
  displayName: string;
  currency: string;
  preferredAssets: string[];
  isPremium: boolean;
  subscriptionTier: SubscriptionTier;
  billingCycle: string;
  subscriptionStartedAt: string | null;
  subscriptionExpiresAt: string | null;
  emailReminders: boolean;
  emailWeeklySummary: boolean;
  emailSupportReplies: boolean;
  emailWelcome: boolean;
  emailDripCampaign: boolean;
  gender: string;
  userCategory: string;
  categoryExpiresAt: string | null;
}

interface StatsData {
  totalUsers: number;
  totalTrades: number;
  totalAccounts: number;
  activeToday: number;
  premiumCount: number;
  freeCount: number;
  genderCounts: Record<string, number>;
}

interface AgeBreakdown {
  total: number;
  averageAge: number | null;
  youngest: number | null;
  oldest: number | null;
  averageAgeMale: number | null;
  averageAgeFemale: number | null;
  averageAgeOther: number | null;
  maleCount: number;
  femaleCount: number;
  otherCount: number;
}

interface ChartDataPoint {
  month: string;
  signups: number;
  active: number;
  trades: number;
}

const AdminDashboard = () => {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading: roleLoading } = useUserRole();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [stats, setStats] = useState<StatsData>({ totalUsers: 0, totalTrades: 0, totalAccounts: 0, activeToday: 0, premiumCount: 0, freeCount: 0, genderCounts: {} });
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [sectionDefaults, setSectionDefaults] = useState<Record<string, { label: string; free: boolean }>>({});
  const [ageBreakdown, setAgeBreakdown] = useState<AgeBreakdown | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [togglingPremium, setTogglingPremium] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'cards'>(() => {
    return (localStorage.getItem('admin-view-mode') as 'list' | 'cards') || 'list';
  });
  const [activeCard, setActiveCard] = useState<string | null>(null);
  const [funnelSubView, setFunnelSubView] = useState<'menu' | 'analytics' | 'builder' | 'campaigns' | 'pages' | 'videos' | 'email-lists' | 'email-verification' | 'all-emails' | 'create-emails' | 'cta-library' | 'surveys'>('menu');
  const [contentSubView, setContentSubView] = useState<'menu' | 'faqs' | 'coming-soon' | 'blog-writer'>('menu');
  const [usersSubView, setUsersSubView] = useState<'menu' | 'stats' | 'activity' | 'email-prefs' | 'charts' | 'admin-reset'>('menu');
  const [contactSubView, setContactSubView] = useState<'menu' | 'submissions' | 'messaging' | 'email-support'>('menu');
  const [budgetSubView, setBudgetSubView] = useState<'menu' | 'budget' | 'goals' | 'receipts' | 'future-purchases'>('menu');
  const [revenueSubView, setRevenueSubView] = useState<'menu' | 'revenue' | 'access'>('menu');
  const [contactsCrmSubView, setContactsCrmSubView] = useState<'menu' | 'crm' | 'marketing' | 'referrals' | 'pipeline'>('menu');
  const deleteConfirm = useDeleteConfirm();
  const [deletingUser, setDeletingUser] = useState(false);

  const handleDeleteUser = async (userId: string) => {
    setDeletingUser(true);
    try {
      const { error } = await supabase.functions.invoke("admin-delete-user", {
        body: { targetUserId: userId },
      });
      if (error) throw error;
      setUsers(prev => prev.filter(u => u.id !== userId));
      toast.success("User deleted successfully");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete user");
    }
    setDeletingUser(false);
  };

  const [cardColors, setCardColors] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem('admin-card-colors') || '{}');
    } catch { return {}; }
  });
  const handleCardColor = (key: string, color: string) => {
    setCardColors(prev => {
      const next = { ...prev };
      if (color) next[key] = color; else delete next[key];
      localStorage.setItem('admin-card-colors', JSON.stringify(next));
      return next;
    });
  };
  const cardStyle = (key: string, fallbackGradient: string) => {
    const c = cardColors[key];
    if (c) return { background: `linear-gradient(135deg, ${c}33 0%, ${c}0D 100%)` };
    return {};
  };
  const iconStyle = (key: string) => {
    const c = cardColors[key];
    if (c) return { color: c };
    return {};
  };

  const SubCard = ({ cardKey, icon: Icon, label, desc, fallbackColor, fallbackIconColor, onClick }: { cardKey: string; icon: typeof Users; label: string; desc: string; fallbackColor: string; fallbackIconColor: string; onClick: () => void }) => (
    <button
      onClick={onClick}
      className={cn("group relative text-left p-6 rounded-2xl border border-border bg-gradient-to-br transition-all duration-300 hover:scale-[1.02] hover:shadow-lg hover:border-primary/30", !cardColors[cardKey] && fallbackColor)}
      style={cardStyle(cardKey, fallbackColor)}
    >
      <AdminCardColorPicker cardKey={cardKey} currentColor={cardColors[cardKey]} onColorChange={handleCardColor} />
      <div className={cn("w-10 h-10 rounded-xl bg-card/80 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform", !cardColors[cardKey] && fallbackIconColor)} style={iconStyle(cardKey)}>
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="font-bold text-foreground text-sm mb-1">{label}</h3>
      <p className="text-xs text-muted-foreground">{desc}</p>
    </button>
  );

  const ADMIN_SECTIONS = ['users-stats', 'calendar', 'tasks', 'budget-goals', 'funnels', 'content', 'revenue-access', 'contact-submissions', 'contacts', 'written-processes'];
  const { order, isReordering, setIsReordering, moveUp, moveDown, resetOrder, reorderByDrag } = useWidgetOrder('admin-dashboard-order', ADMIN_SECTIONS);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const dragHappenedRef = React.useRef(false);

  useEffect(() => {
    if (!isAdmin || roleLoading) return;
    fetchData();
  }, [isAdmin, roleLoading]);

  const fetchData = async () => {
    setLoading(true);
    const { data: statsData } = await supabase.functions.invoke("admin-stats");
    if (statsData) {
      setStats(statsData.stats);
      setUsers(statsData.users || []);
      setChartData(statsData.chartData || []);
      if (statsData.sectionDefaults) setSectionDefaults(statsData.sectionDefaults);
      if (statsData.ageBreakdown) setAgeBreakdown(statsData.ageBreakdown);
    }
    setLoading(false);
  };

  if (authLoading || roleLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;
  if (!isAdmin) return <Navigate to="/" replace />;

  const filteredUsers = users.filter(u =>
    u.email?.toLowerCase().includes(search.toLowerCase()) ||
    u.displayName?.toLowerCase().includes(search.toLowerCase())
  );

  const statCards = [
    { label: "Total Users", value: stats.totalUsers, icon: Users, color: "text-primary" },
    { label: "Total Trades", value: stats.totalTrades, icon: BarChart3, color: "text-profit" },
    { label: "Trading Accounts", value: stats.totalAccounts, icon: TrendingUp, color: "text-blue-400" },
    { label: "Active Today", value: stats.activeToday, icon: Shield, color: "text-yellow-400" },
  ];

  const toggleViewMode = (mode: 'list' | 'cards') => {
    setViewMode(mode);
    localStorage.setItem('admin-view-mode', mode);
    if (mode === 'list') setActiveCard(null);
    setFunnelSubView('menu');
    setContentSubView('menu');
    setUsersSubView('menu');
    setBudgetSubView('menu');
    setRevenueSubView('menu');
    setContactSubView('menu');
    setContactsCrmSubView('menu');
  };

  const CARD_MENU_ITEMS = [
    { key: 'users-stats', icon: Users, label: 'Users & Activity', desc: 'User stats, click tracking, email prefs & analytics charts', color: 'from-cyan-500/20 to-cyan-500/5', iconColor: 'text-cyan-400' },
    { key: 'calendar', icon: CalendarDays, label: 'Calendar', desc: 'Bills, deadlines, SLA tracking & schedules', color: 'from-indigo-500/20 to-indigo-500/5', iconColor: 'text-indigo-400' },
    { key: 'tasks', icon: ClipboardList, label: 'Tasks', desc: 'Task management, AI flows & automations', color: 'from-fuchsia-500/20 to-fuchsia-500/5', iconColor: 'text-fuchsia-400' },
    { key: 'budget-goals', icon: Receipt, label: 'Budget & Goals', desc: 'Expenses, income, payments & business objectives', color: 'from-green-500/20 to-green-500/5', iconColor: 'text-green-400' },
    { key: 'revenue-access', icon: DollarSign, label: 'Revenue & Access', desc: 'Subscription revenue, tiers & feature access control', color: 'from-emerald-500/20 to-emerald-500/5', iconColor: 'text-emerald-400' },
    { key: 'funnels', icon: Globe, label: 'Funnels & Campaigns', desc: 'Landing pages, analytics, email flows & retention', color: 'from-sky-500/20 to-sky-500/5', iconColor: 'text-sky-400' },
    { key: 'contact-submissions', icon: MessageCircle, label: 'Contact Submissions', desc: 'Bug reports, suggestions & enquiries', color: 'from-violet-500/20 to-violet-500/5', iconColor: 'text-violet-400' },
    { key: 'content', icon: BookOpen, label: 'Content', desc: 'FAQs & upcoming feature announcements', color: 'from-teal-500/20 to-teal-500/5', iconColor: 'text-teal-400' },
    { key: 'contacts', icon: Contact, label: 'Contacts', desc: 'Business contacts, referrers, marketers & CRM', color: 'from-pink-500/20 to-pink-500/5', iconColor: 'text-pink-400' },
    { key: 'written-processes', icon: FileText, label: 'Written Processes', desc: 'Step-by-step guides & SOPs for admin operations', color: 'from-amber-500/20 to-amber-500/5', iconColor: 'text-amber-400' },
  ];

  const CARD_SUB_ITEMS: Record<string, { label: string; icon: typeof Users }[]> = {
      'users-stats': [
      { label: 'Users & Stats', icon: Users },
      { label: 'User Activity', icon: Activity },
      { label: 'Email Preferences', icon: Mail },
      { label: 'Analytics Charts', icon: PieChart },
    ],
    'contact-submissions': [
      { label: 'Contact Submissions', icon: MessageCircle },
      { label: 'In-App Messages', icon: Send },
      { label: 'Email Support', icon: Mail },
    ],
    'budget-goals': [
      { label: 'Budget', icon: Receipt },
      { label: 'Business Goals', icon: Target },
      { label: 'Receipts & Invoices', icon: FileText },
      { label: 'Future Purchases', icon: ShoppingCart },
    ],
    'revenue-access': [
      { label: 'Revenue & Tiers', icon: DollarSign },
      { label: 'Section Access Control', icon: Shield },
    ],
    'contacts': [
      { label: 'CRM', icon: Contact },
      { label: 'Marketing Contacts', icon: Briefcase },
      { label: 'Referrals', icon: Link2 },
    ],
    'funnels': [
      { label: 'Funnel Builder', icon: Globe },
      { label: 'Funnel Analytics', icon: BarChart3 },
      { label: 'Campaigns & Retention', icon: Megaphone },
      { label: 'Video Library', icon: Film },
    ],
    'content': [
      { label: 'FAQs', icon: HelpCircle },
      { label: 'Coming Soon', icon: Rocket },
      { label: 'Blog Writer', icon: FileText },
    ],
  };

  const renderSectionContent = (sectionId: string) => {
    switch (sectionId) {
      case 'stats':
      case 'users-table':
        return renderUsersTable();
      case 'users-stats':
        return (
          <div className="animate-fade-in">
            {usersSubView === 'menu' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl">
                <SubCard cardKey="sub-users-stats" icon={Users} label="Users & Stats" desc="Overview stats, user table & drill-down details" fallbackColor="from-cyan-500/20 to-cyan-500/5" fallbackIconColor="text-cyan-400" onClick={() => setUsersSubView('stats')} />
                <SubCard cardKey="sub-users-activity" icon={Activity} label="User Activity" desc="Track clicks, page visits & interactions per user" fallbackColor="from-rose-500/20 to-rose-500/5" fallbackIconColor="text-rose-400" onClick={() => setUsersSubView('activity')} />
                <SubCard cardKey="sub-users-email" icon={Mail} label="Email Preferences" desc="User email notification settings & unsubscribe" fallbackColor="from-orange-500/20 to-orange-500/5" fallbackIconColor="text-orange-400" onClick={() => setUsersSubView('email-prefs')} />
                <SubCard cardKey="sub-users-charts" icon={PieChart} label="Analytics Charts" desc="Signup trends, user distribution & behavior" fallbackColor="from-pink-500/20 to-pink-500/5" fallbackIconColor="text-pink-400" onClick={() => setUsersSubView('charts')} />
                <SubCard cardKey="sub-users-reset" icon={Shield} label="Admin Password Reset" desc="Set a new password for an admin when email is down" fallbackColor="from-red-500/20 to-red-500/5" fallbackIconColor="text-red-400" onClick={() => setUsersSubView('admin-reset')} />
              </div>
            ) : (
              <div>
                <button onClick={() => setUsersSubView('menu')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Back to Users & Activity
                </button>
                {usersSubView === 'stats' ? renderUsersTable() : usersSubView === 'activity' ? (
                  <UserActivityAnalytics users={users.map(u => ({ id: u.id, email: u.email, displayName: u.displayName }))} />
                ) : usersSubView === 'email-prefs' ? (
                  <EmailPreferencesSection users={users.map(u => ({
                    id: u.id,
                    email: u.email,
                    displayName: u.displayName,
                    emailReminders: u.emailReminders ?? true,
                    emailWeeklySummary: u.emailWeeklySummary ?? true,
                    emailSupportReplies: u.emailSupportReplies ?? true,
                    emailWelcome: u.emailWelcome ?? true,
                    emailDripCampaign: u.emailDripCampaign ?? true,
                  }))} />
                ) : usersSubView === 'admin-reset' ? (
                  <AdminPasswordReset />
                ) : (
                  <div className="space-y-6">
                    <AnalyticsCharts chartData={chartData} premiumCount={stats.premiumCount} freeCount={stats.freeCount} />
                    <div className="border-t border-border pt-6">
                      <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">📊 User Behavior & Tier Metrics</h2>
                      <UserBehaviorChart totalUsers={stats.totalUsers} premiumCount={stats.premiumCount} freeCount={stats.freeCount} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      case 'calendar':
        return <AdminCalendarSection />;
      case 'tasks':
        return <AdminTasksSection />;
      case 'business-goals':
        return <AdminBusinessGoalsSection />;
      case 'budget':
        return loading ? null : <AdminBudgetSection users={users} />;
      case 'budget-goals':
        return (
          <div className="animate-fade-in">
            {budgetSubView === 'menu' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-4xl">
                <SubCard cardKey="sub-budget" icon={Receipt} label="Budget" desc="Expenses, income, PayPal balance & payments" fallbackColor="from-green-500/20 to-green-500/5" fallbackIconColor="text-green-400" onClick={() => setBudgetSubView('budget')} />
                <SubCard cardKey="sub-goals" icon={Target} label="Business Goals" desc="Track business objectives, milestones & KPIs" fallbackColor="from-teal-500/20 to-teal-500/5" fallbackIconColor="text-teal-400" onClick={() => setBudgetSubView('goals')} />
                <SubCard cardKey="sub-receipts" icon={FileText} label="Receipts & Invoices" desc="View & manage all uploaded documents" fallbackColor="from-amber-500/20 to-amber-500/5" fallbackIconColor="text-amber-400" onClick={() => setBudgetSubView('receipts')} />
                <SubCard cardKey="sub-future-purchases" icon={ShoppingCart} label="Future Purchases" desc="Plan & track upcoming purchases" fallbackColor="from-violet-500/20 to-violet-500/5" fallbackIconColor="text-violet-400" onClick={() => setBudgetSubView('future-purchases')} />
              </div>
            ) : (
              <div>
                <button onClick={() => setBudgetSubView('menu')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Back to Budget & Goals
                </button>
                {budgetSubView === 'budget' ? (
                  loading ? null : <AdminBudgetSection users={users} />
                ) : budgetSubView === 'receipts' ? (
                  <AdminReceiptsSection />
                ) : budgetSubView === 'future-purchases' ? (
                  <FuturePurchasesSection />
                ) : (
                  <AdminBusinessGoalsSection />
                )}
              </div>
            )}
          </div>
        );
      case 'revenue':
        return loading ? null : (
          <div className="space-y-6">
            <RevenueSection users={users} onUserTierChange={(userId, newTier) => setUsers(prev => prev.map(u => u.id === userId ? { ...u, subscriptionTier: newTier, isPremium: newTier !== 'free' } : u))} />
            <div className="border-t border-border pt-6">
              <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">🔄 Tier Migration & Billing Rules</h2>
              <TierMigrationChart />
            </div>
          </div>
        );
      case 'revenue-access':
        return (
          <div className="animate-fade-in">
            {revenueSubView === 'menu' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl">
                <SubCard cardKey="sub-revenue" icon={DollarSign} label="Revenue & Tiers" desc="Subscription revenue & tier management" fallbackColor="from-emerald-500/20 to-emerald-500/5" fallbackIconColor="text-emerald-400" onClick={() => setRevenueSubView('revenue')} />
                <SubCard cardKey="sub-access" icon={Settings} label="Section Control" desc="Feature access & section defaults" fallbackColor="from-amber-500/20 to-amber-500/5" fallbackIconColor="text-amber-400" onClick={() => setRevenueSubView('access')} />
              </div>
            ) : (
              <div>
                <button onClick={() => setRevenueSubView('menu')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Back to Revenue & Access
                </button>
                {revenueSubView === 'revenue' ? (
                  loading ? null : (
                    <div className="space-y-6">
                      <RevenueSection users={users} onUserTierChange={(userId, newTier) => setUsers(prev => prev.map(u => u.id === userId ? { ...u, subscriptionTier: newTier, isPremium: newTier !== 'free' } : u))} />
                      <div className="border-t border-border pt-6">
                        <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">🔄 Tier Migration & Billing Rules</h2>
                        <TierMigrationChart />
                      </div>
                    </div>
                  )
                ) : (
                  (loading || Object.keys(sectionDefaults).length === 0) ? null : (
                    <SectionControlCard
                      sectionDefaults={sectionDefaults}
                      onUpdate={setSectionDefaults}
                      users={users.map(u => ({ id: u.id, email: u.email, displayName: u.displayName, subscriptionTier: u.subscriptionTier }))}
                      onSelectUser={(userId) => { setExpandedUserId(userId); setTimeout(() => document.getElementById(`user-row-${userId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100); }}
                    />
                  )
                )}
              </div>
            )}
          </div>
        );
      case 'funnels':
        return (
          <div className="animate-fade-in">
            {funnelSubView === 'menu' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 max-w-5xl">
                <SubCard cardKey="sub-page-manager" icon={Globe} label="Page Manager" desc="Edit, copy & manage all static pages" fallbackColor="from-orange-500/20 to-orange-500/5" fallbackIconColor="text-orange-400" onClick={() => setFunnelSubView('pages')} />
                <SubCard cardKey="sub-funnel-builder" icon={Globe} label="Funnel Builder" desc="Create campaign landing pages & funnels" fallbackColor="from-purple-500/20 to-purple-500/5" fallbackIconColor="text-purple-400" onClick={() => setFunnelSubView('builder')} />
                <SubCard cardKey="sub-funnel-analytics" icon={TrendingDown} label="Funnel Analytics" desc="Page views, signups, conversions & campaigns" fallbackColor="from-sky-500/20 to-sky-500/5" fallbackIconColor="text-sky-400" onClick={() => setFunnelSubView('analytics')} />
                <SubCard cardKey="sub-campaigns" icon={Megaphone} label="Campaigns & Retention" desc="Email flows, drip sequences & retention" fallbackColor="from-lime-500/20 to-lime-500/5" fallbackIconColor="text-lime-400" onClick={() => setFunnelSubView('campaigns')} />
                <SubCard cardKey="sub-videos" icon={Film} label="Video Library" desc="Promo videos for sales & social media" fallbackColor="from-rose-500/20 to-rose-500/5" fallbackIconColor="text-rose-400" onClick={() => setFunnelSubView('videos')} />
                <SubCard cardKey="sub-email-lists" icon={Mail} label="Email Lists" desc="Captured leads & mailing list subscribers" fallbackColor="from-amber-500/20 to-amber-500/5" fallbackIconColor="text-amber-400" onClick={() => setFunnelSubView('email-lists')} />
                <SubCard cardKey="sub-email-verification" icon={CheckCircle} label="Email Verification" desc="Track verification sent & verified users" fallbackColor="from-pink-500/20 to-pink-500/5" fallbackIconColor="text-pink-400" onClick={() => setFunnelSubView('email-verification')} />
                <SubCard cardKey="sub-all-emails" icon={Copy} label="Copies Of All Emails" desc="Complete log of every email sent" fallbackColor="from-cyan-500/20 to-cyan-500/5" fallbackIconColor="text-cyan-400" onClick={() => setFunnelSubView('all-emails')} />
                <SubCard cardKey="sub-create-emails" icon={Pencil} label="Create Emails" desc="AI-assisted email creation & editor" fallbackColor="from-indigo-500/20 to-indigo-500/5" fallbackIconColor="text-indigo-400" onClick={() => setFunnelSubView('create-emails')} />
                <SubCard cardKey="sub-cta-library" icon={Rocket} label="CTA Library" desc="Reusable CTA buttons & blocks for emails" fallbackColor="from-fuchsia-500/20 to-fuchsia-500/5" fallbackIconColor="text-fuchsia-400" onClick={() => setFunnelSubView('cta-library')} />
                <SubCard cardKey="sub-surveys" icon={ClipboardList} label="Surveys" desc="Build quick surveys & embed in emails" fallbackColor="from-violet-500/20 to-violet-500/5" fallbackIconColor="text-violet-400" onClick={() => setFunnelSubView('surveys')} />
              </div>
            ) : (
              <div>
                <button onClick={() => setFunnelSubView('menu')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Back to Funnels & Campaigns
                </button>
                {funnelSubView === 'pages' ? <PageManagerSection /> : funnelSubView === 'analytics' ? <FunnelAnalytics /> : funnelSubView === 'builder' ? <FunnelBuilderSection /> : funnelSubView === 'videos' ? <AdminVideosSection /> : funnelSubView === 'email-lists' ? <EmailListsSection /> : funnelSubView === 'email-verification' ? <EmailVerificationSection /> : funnelSubView === 'all-emails' ? <AllEmailCopiesSection /> : funnelSubView === 'create-emails' ? <CreateEmailsSection /> : funnelSubView === 'cta-library' ? <EmailCTALibrary /> : funnelSubView === 'surveys' ? <AdminSurveysSection /> : <CampaignsRetentionSection />}
              </div>
            )}
          </div>
        );
      case 'content':
        return (
          <div className="animate-fade-in">
            {contentSubView === 'menu' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl">
                <SubCard cardKey="sub-faqs" icon={HelpCircle} label="FAQs" desc="Manage frequently asked questions" fallbackColor="from-teal-500/20 to-teal-500/5" fallbackIconColor="text-teal-400" onClick={() => setContentSubView('faqs')} />
                <SubCard cardKey="sub-coming-soon" icon={Rocket} label="Coming Soon" desc="Manage upcoming feature announcements" fallbackColor="from-rose-500/20 to-rose-500/5" fallbackIconColor="text-rose-400" onClick={() => setContentSubView('coming-soon')} />
                <SubCard cardKey="sub-blog-writer" icon={FileText} label="Blog Writer" desc="AI-powered blog creation & management" fallbackColor="from-indigo-500/20 to-indigo-500/5" fallbackIconColor="text-indigo-400" onClick={() => setContentSubView('blog-writer')} />
              </div>
            ) : (
              <div>
                <button onClick={() => setContentSubView('menu')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Back to Content
                </button>
                {contentSubView === 'faqs' ? <FAQAdminSection /> : contentSubView === 'coming-soon' ? <ComingSoonAdminSection /> : <BlogWriterSection />}
              </div>
            )}
          </div>
        );
      case 'contact-submissions':
        return (
          <div className="animate-fade-in">
            {contactSubView === 'menu' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl">
                <SubCard cardKey="sub-contact-submissions" icon={MessageCircle} label="Contact Submissions" desc="Bug reports, suggestions & referrer requests" fallbackColor="from-violet-500/20 to-violet-500/5" fallbackIconColor="text-violet-400" onClick={() => setContactSubView('submissions')} />
                <SubCard cardKey="sub-contact-messaging" icon={Send} label="In-App Messages" desc="Send messages to individual users or broadcast to all" fallbackColor="from-indigo-500/20 to-indigo-500/5" fallbackIconColor="text-indigo-400" onClick={() => setContactSubView('messaging')} />
                <SubCard cardKey="sub-email-support" icon={Mail} label="Email Support" desc="Emails to support@mytradingmate.app & website enquiries" fallbackColor="from-rose-500/20 to-rose-500/5" fallbackIconColor="text-rose-400" onClick={() => setContactSubView('email-support')} />
              </div>
            ) : (
              <div>
                <button onClick={() => setContactSubView('menu')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Back to Contact Submissions
                </button>
                {contactSubView === 'submissions' ? <ContactSubmissionsSection /> : contactSubView === 'email-support' ? <EmailSupportSection /> : (
                  <AdminMessaging users={users.map(u => ({ id: u.id, email: u.email, displayName: u.displayName }))} />
                )}
              </div>
            )}
          </div>
        );
      case 'contacts':
        return (
          <div className="animate-fade-in">
            {contactsCrmSubView === 'menu' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-4xl">
                <SubCard cardKey="sub-pipeline" icon={Target} label="Pipeline" desc="Referral contacts pipeline kanban board" fallbackColor="from-emerald-500/20 to-emerald-500/5" fallbackIconColor="text-emerald-400" onClick={() => setContactsCrmSubView('pipeline')} />
                <SubCard cardKey="sub-crm" icon={Contact} label="CRM" desc="Business contacts, categories & activity timeline" fallbackColor="from-pink-500/20 to-pink-500/5" fallbackIconColor="text-pink-400" onClick={() => setContactsCrmSubView('crm')} />
                <SubCard cardKey="sub-marketing-contacts" icon={Briefcase} label="Marketing Contacts" desc="Marketing partners, UTM links & campaigns" fallbackColor="from-orange-500/20 to-orange-500/5" fallbackIconColor="text-orange-400" onClick={() => setContactsCrmSubView('marketing')} />
                <SubCard cardKey="sub-referrals" icon={Link2} label="Referrals" desc="Referral codes, referrers & signups" fallbackColor="from-blue-500/20 to-blue-500/5" fallbackIconColor="text-blue-400" onClick={() => setContactsCrmSubView('referrals')} />
              </div>
            ) : (
              <div>
                <button onClick={() => setContactsCrmSubView('menu')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
                  <ArrowLeft className="w-4 h-4" /> Back to Contacts
                </button>
                {contactsCrmSubView === 'crm' ? <AdminContacts /> : contactsCrmSubView === 'marketing' ? <MarketingContacts /> : contactsCrmSubView === 'pipeline' ? <ReferralSection viewOnly="pipeline" /> : loading ? null : <ReferralSection />}
              </div>
            )}
          </div>
        );
      case 'written-processes':
        return <WrittenProcessesSection />;
      case 'faqs':
        return <FAQAdminSection />;
      case 'coming-soon':
        return <ComingSoonAdminSection />;
      case 'email-preferences':
        return loading ? null : <EmailPreferencesSection users={users.map(u => ({
          id: u.id,
          email: u.email,
          displayName: u.displayName,
          emailReminders: u.emailReminders ?? true,
          emailWeeklySummary: u.emailWeeklySummary ?? true,
          emailSupportReplies: u.emailSupportReplies ?? true,
          emailWelcome: u.emailWelcome ?? true,
          emailDripCampaign: u.emailDripCampaign ?? true,
        }))} />;
      case 'charts':
        return loading ? null : (
          <div className="space-y-6">
            <AnalyticsCharts chartData={chartData} premiumCount={stats.premiumCount} freeCount={stats.freeCount} />
            <div className="border-t border-border pt-6">
              <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">📊 User Behavior & Tier Metrics</h2>
              <UserBehaviorChart totalUsers={stats.totalUsers} premiumCount={stats.premiumCount} freeCount={stats.freeCount} />
            </div>
          </div>
        );
      case 'section-control':
        return (loading || Object.keys(sectionDefaults).length === 0) ? null : (
          <SectionControlCard
            sectionDefaults={sectionDefaults}
            onUpdate={setSectionDefaults}
            users={users.map(u => ({ id: u.id, email: u.email, displayName: u.displayName, subscriptionTier: u.subscriptionTier }))}
            onSelectUser={(userId) => { setExpandedUserId(userId); setTimeout(() => document.getElementById(`user-row-${userId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100); }}
          />
        );
      case 'users-table':
        return renderUsersTable();
      default:
        return null;
    }
  };

  return (
    <>
    <DeleteConfirmDialog
      open={deleteConfirm.isOpen}
      onOpenChange={(open) => { if (!open) deleteConfirm.cancelDelete(); }}
      onConfirm={() => deleteConfirm.confirmDelete(handleDeleteUser)}
      title="Delete User"
      description="Are you sure you want to permanently delete this user? All their data will be removed. This action cannot be undone."
    />
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {activeCard ? (
            <button onClick={() => { setActiveCard(null); setFunnelSubView('menu'); setContentSubView('menu'); setUsersSubView('menu'); setBudgetSubView('menu'); setRevenueSubView('menu'); }} className="text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <Link to="/" className="text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
          )}
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              {activeCard ? CARD_MENU_ITEMS.find(c => c.key === activeCard)?.label || 'Admin Dashboard' : 'Admin Dashboard'}
            </h1>
            <p className="text-xs text-muted-foreground">
              {activeCard ? CARD_MENU_ITEMS.find(c => c.key === activeCard)?.desc : 'Manage users and monitor app activity'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-muted rounded-lg p-0.5 border border-border">
            <button
              onClick={() => toggleViewMode('list')}
              className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all", viewMode === 'list' ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
            <button
              onClick={() => toggleViewMode('cards')}
              className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all", viewMode === 'cards' ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Cards
            </button>
          </div>
          <ReorderToggle isReordering={isReordering} onToggle={() => setIsReordering(!isReordering)} onReset={resetOrder} />
          <button onClick={fetchData} disabled={loading} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm bg-primary/10 text-primary hover:bg-primary/20 transition-colors disabled:opacity-50">
            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} /> Refresh
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 space-y-6">
        {viewMode === 'cards' && !activeCard ? (
          /* Card Menu Grid — respect saved order */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {order.map((key, i) => {
              const item = CARD_MENU_ITEMS.find(c => c.key === key);
              if (!item) return null;
              const subItems = CARD_SUB_ITEMS[item.key];
              const cardButton = (
                <button
                  key={item.key}
                  draggable
                  onDragStart={(e) => { dragHappenedRef.current = false; e.dataTransfer.setData('text/plain', item.key); e.dataTransfer.effectAllowed = 'move'; }}
                  onDrag={() => { dragHappenedRef.current = true; }}
                  onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverKey(item.key); }}
                  onDragLeave={() => setDragOverKey(null)}
                  onDrop={(e) => { e.preventDefault(); const fromKey = e.dataTransfer.getData('text/plain'); reorderByDrag(fromKey, item.key); setDragOverKey(null); }}
                  onDragEnd={() => { setDragOverKey(null); }}
                  onClick={() => { if (dragHappenedRef.current) { dragHappenedRef.current = false; return; } setActiveCard(item.key); }}
                  className={cn(
                    "group relative text-left p-5 rounded-2xl border border-border bg-gradient-to-br transition-all duration-300 hover:scale-[1.02] hover:shadow-lg hover:border-primary/30 animate-fade-in cursor-grab active:cursor-grabbing w-full",
                    !cardColors[item.key] && item.color,
                    dragOverKey === item.key && "ring-2 ring-primary/50 scale-[1.03]"
                  )}
                  style={{ ...cardStyle(item.key, item.color), animationDelay: `${i * 0.05}s` }}
                >
                  <AdminCardColorPicker cardKey={item.key} currentColor={cardColors[item.key]} onColorChange={handleCardColor} />
                  <div className={cn("w-10 h-10 rounded-xl bg-card/80 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform", !cardColors[item.key] && item.iconColor)} style={iconStyle(item.key)}>
                    <item.icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-foreground text-sm mb-1">{item.label}</h3>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </button>
              );

              if (!subItems) return cardButton;

              return (
                <HoverCard key={item.key} openDelay={300} closeDelay={100}>
                  <HoverCardTrigger asChild>
                    {cardButton}
                  </HoverCardTrigger>
                  <HoverCardContent side="bottom" align="start" className="w-52 p-3">
                    <p className="text-xs font-semibold text-foreground mb-2">Contains</p>
                    <ul className="space-y-1.5">
                      {subItems.map((sub) => (
                        <li key={sub.label} className="flex items-center gap-2 text-xs text-muted-foreground">
                          <sub.icon className="w-3.5 h-3.5 text-primary/70 shrink-0" />
                          {sub.label}
                        </li>
                      ))}
                    </ul>
                  </HoverCardContent>
                </HoverCard>
              );
            })}
          </div>
        ) : viewMode === 'cards' && activeCard ? (
          /* Single Card Content */
          <div className="animate-fade-in">
            {renderSectionContent(activeCard)}
          </div>
        ) : (
          /* List View (original) */
          order.map((sectionId, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === order.length - 1;
            const controls = isReordering ? (
              <WidgetReorderControls id={sectionId} isFirst={isFirst} isLast={isLast} onMoveUp={moveUp} onMoveDown={moveDown} />
            ) : null;

            return (
              <div key={sectionId} className="flex items-start">
                {controls}
                <div className="flex-1">
                  {renderSectionContent(sectionId)}
                </div>
              </div>
            );
          })
        )}
      </main>
    </div>
    </>
  );

  function renderUsersTable() {
    return (
      <div className="space-y-4">
        {/* Overview Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((s) => (
            <div key={s.label} className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center justify-between mb-2"><s.icon className={cn("w-5 h-5", s.color)} /></div>
              <p className="text-2xl font-bold text-foreground">{loading ? "—" : s.value.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
        {/* Gender Breakdown */}
        {Object.keys(stats.genderCounts || {}).length > 0 && (
          <div className="bg-card border border-border rounded-xl p-4">
            <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              Gender Breakdown
            </h3>
            <div className="flex flex-wrap gap-3">
              {Object.entries(stats.genderCounts).map(([gender, count]) => {
                const icon = gender === "male" ? "👨" : gender === "female" ? "👩" : "🧑";
                const label = gender.charAt(0).toUpperCase() + gender.slice(1);
                return (
                  <div key={gender} className="flex items-center gap-2 bg-muted/50 border border-border rounded-lg px-3 py-2">
                    <span className="text-lg">{icon}</span>
                    <span className="text-sm font-medium text-foreground">{count}</span>
                    <span className="text-xs text-muted-foreground">{label}{count !== 1 ? (gender === "male" ? " Men" : gender === "female" ? " Women" : "") : (gender === "male" ? " Man" : gender === "female" ? " Woman" : "")}</span>
                  </div>
                );
              })}
              <div className="flex items-center gap-2 bg-muted/30 border border-border/50 rounded-lg px-3 py-2">
                <span className="text-lg">📊</span>
                <span className="text-sm font-medium text-foreground">{Object.values(stats.genderCounts).reduce((a, b) => a + b, 0)}</span>
                <span className="text-xs text-muted-foreground">Total Responded</span>
              </div>
            </div>
          </div>
        )}
        {/* Age Breakdown */}
        {ageBreakdown && ageBreakdown.total > 0 && (
          <div className="bg-card border border-border rounded-xl p-4">
            <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              🎂 Age Breakdown
            </h3>
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2 bg-muted/50 border border-border rounded-lg px-3 py-2">
                <span className="text-lg">📊</span>
                <span className="text-sm font-medium text-foreground">{ageBreakdown.averageAge}</span>
                <span className="text-xs text-muted-foreground">Avg Age (All)</span>
              </div>
              {ageBreakdown.youngest !== null && (
                <div className="flex items-center gap-2 bg-muted/50 border border-border rounded-lg px-3 py-2">
                  <span className="text-lg">👶</span>
                  <span className="text-sm font-medium text-foreground">{ageBreakdown.youngest}</span>
                  <span className="text-xs text-muted-foreground">Youngest</span>
                </div>
              )}
              {ageBreakdown.oldest !== null && (
                <div className="flex items-center gap-2 bg-muted/50 border border-border rounded-lg px-3 py-2">
                  <span className="text-lg">🧓</span>
                  <span className="text-sm font-medium text-foreground">{ageBreakdown.oldest}</span>
                  <span className="text-xs text-muted-foreground">Oldest</span>
                </div>
              )}
              {ageBreakdown.averageAgeMale !== null && (
                <div className="flex items-center gap-2 bg-muted/50 border border-border rounded-lg px-3 py-2">
                  <span className="text-lg">👨</span>
                  <span className="text-sm font-medium text-foreground">{ageBreakdown.averageAgeMale}</span>
                  <span className="text-xs text-muted-foreground">Avg Age ({ageBreakdown.maleCount} {ageBreakdown.maleCount === 1 ? "Man" : "Men"})</span>
                </div>
              )}
              {ageBreakdown.averageAgeFemale !== null && (
                <div className="flex items-center gap-2 bg-muted/50 border border-border rounded-lg px-3 py-2">
                  <span className="text-lg">👩</span>
                  <span className="text-sm font-medium text-foreground">{ageBreakdown.averageAgeFemale}</span>
                  <span className="text-xs text-muted-foreground">Avg Age ({ageBreakdown.femaleCount} {ageBreakdown.femaleCount === 1 ? "Woman" : "Women"})</span>
                </div>
              )}
              {ageBreakdown.averageAgeOther !== null && (
                <div className="flex items-center gap-2 bg-muted/50 border border-border rounded-lg px-3 py-2">
                  <span className="text-lg">🧑</span>
                  <span className="text-sm font-medium text-foreground">{ageBreakdown.averageAgeOther}</span>
                  <span className="text-xs text-muted-foreground">Avg Age ({ageBreakdown.otherCount} Other)</span>
                </div>
              )}
              <div className="flex items-center gap-2 bg-muted/30 border border-border/50 rounded-lg px-3 py-2">
                <span className="text-lg">🎂</span>
                <span className="text-sm font-medium text-foreground">{ageBreakdown.total}</span>
                <span className="text-xs text-muted-foreground">Users with Birthday</span>
              </div>
            </div>
          </div>
        )}
        {/* Users Table */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between gap-3">
          <h2 className="font-semibold text-foreground">All Users</h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search by email or name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-3 py-1.5 text-sm bg-muted border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
            <AddUserDialog onAdded={fetchData} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="text-left px-4 py-3 font-medium w-8"></th>
                <th className="text-left px-4 py-3 font-medium">User</th>
                <th className="text-left px-4 py-3 font-medium">Joined</th>
                <th className="text-left px-4 py-3 font-medium">Last Sign In</th>
                <th className="text-center px-4 py-3 font-medium">Trades</th>
                <th className="text-center px-4 py-3 font-medium">Accounts</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Loading...</td></tr>
              ) : filteredUsers.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">No users found</td></tr>
              ) : (
                filteredUsers.map((u) => {
                  const isExpanded = expandedUserId === u.id;
                  return (
                    <React.Fragment key={u.id}>
                      <tr
                        id={`user-row-${u.id}`}
                        onClick={() => setExpandedUserId(isExpanded ? null : u.id)}
                        className="border-b border-border/50 hover:bg-muted/30 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3">
                          <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", isExpanded && "rotate-180")} />
                        </td>
                        <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                            <p className="text-foreground font-medium">{u.email}</p>
                            {u.subscriptionTier && u.subscriptionTier !== 'free' && (
                              <span className={cn(
                                "px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase",
                                u.subscriptionTier === 'bronze' && "bg-amber-700/15 text-amber-700",
                                u.subscriptionTier === 'silver' && "bg-slate-400/15 text-slate-400",
                                u.subscriptionTier === 'gold' && "bg-yellow-500/15 text-yellow-500",
                                u.subscriptionTier === 'platinum' && "bg-violet-400/15 text-violet-400",
                                u.subscriptionTier === 'no_charge' && "bg-emerald-500/15 text-emerald-500",
                              )}>
                                {TIER_LABELS[u.subscriptionTier]}
                              </span>
                            )}
                            {u.userCategory && (
                              <span className={cn(
                                "px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase",
                                u.userCategory === 'beta_tester' && "bg-blue-500/15 text-blue-400",
                                u.userCategory === 'referrer' && "bg-emerald-500/15 text-emerald-400",
                              )}>
                                {u.userCategory === 'beta_tester' ? '🧪 Beta Tester' : '🤝 Referrer'}
                              </span>
                            )}
                          </div>
                          {u.displayName && <p className="text-xs text-muted-foreground">{u.displayName}</p>}
                          <UserCampaignBadges userId={u.id} />
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {new Date(u.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString() : "Never"}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={cn("px-2 py-0.5 rounded-full text-xs font-bold", u.trades > 0 ? "bg-profit/15 text-profit" : "bg-muted text-muted-foreground")}>
                            {u.trades}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={cn("px-2 py-0.5 rounded-full text-xs font-bold", u.accounts > 0 ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>
                            {u.accounts}
                          </span>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${u.id}-detail`} className="border-b border-border/50 bg-muted/20">
                          <td colSpan={6} className="px-6 py-4">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                              <DetailCard icon={BookOpen} label="Trades" value={u.trades} color="text-profit" />
                              <DetailCard icon={Wallet} label="Accounts" value={u.accounts} color="text-primary" />
                              <DetailCard icon={Lightbulb} label="Strategies" value={u.strategies} color="text-yellow-400" />
                              <DetailCard icon={Target} label="Goal Areas" value={u.goals} color="text-blue-400" />
                            </div>
                            <div className="mt-3 flex items-center gap-4 flex-wrap">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-1 rounded-md bg-muted border border-border text-muted-foreground text-[10px] font-mono select-all cursor-pointer" title="Click to select User ID">
                                  ID: {u.id}
                                </span>
                              </div>
                              <UserSuspendButton userId={u.id} userName={u.displayName || u.email} />
                              <AssignCampaignButton userId={u.id} userName={u.displayName || u.email} />
                              <Button
                                size="sm"
                                variant="destructive"
                                className="text-xs h-7 gap-1"
                                onClick={(e) => { e.stopPropagation(); deleteConfirm.requestDelete(u.id); }}
                              >
                                <Trash2 className="w-3 h-3" /> Delete
                              </Button>
                              <div className="flex items-center gap-2">
                                <Crown className="w-3.5 h-3.5 text-yellow-400" />
                                <select
                                  value={u.subscriptionTier || 'free'}
                                  disabled={togglingPremium === u.id}
                                  onChange={async (e) => {
                                    e.stopPropagation();
                                    const newTier = e.target.value as SubscriptionTier;
                                    setTogglingPremium(u.id);
                                    await supabase.functions.invoke("toggle-premium", {
                                      body: { targetUserId: u.id, subscriptionTier: newTier },
                                    });
                                    setUsers(prev => prev.map(usr => usr.id === u.id ? { ...usr, subscriptionTier: newTier, isPremium: newTier !== 'free' } : usr));
                                    setTogglingPremium(null);
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                  className="px-2 py-1 rounded-md text-xs font-bold bg-muted border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                                >
                                  <option value="free">Free</option>
                                  <option value="no_charge">⭐ Admin</option>
                                  <option value="bronze">Bronze</option>
                                  <option value="silver">Silver</option>
                                  <option value="gold">Gold</option>
                                  <option value="platinum">Platinum</option>
                                </select>
                                {togglingPremium === u.id && <span className="text-xs text-muted-foreground">Updating...</span>}
                              </div>
                              {/* User Category */}
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-muted-foreground">Category:</span>
                                <select
                                  value={u.userCategory || ''}
                                  onChange={async (e) => {
                                    e.stopPropagation();
                                    const newCat = e.target.value;
                                    await supabase.from("profiles" as any).update({ user_category: newCat } as any).eq("user_id", u.id);
                                    setUsers(prev => prev.map(usr => usr.id === u.id ? { ...usr, userCategory: newCat } : usr));
                                    toast.success(`Category updated to ${newCat || 'None'}`);
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                  className="px-2 py-1 rounded-md text-xs font-bold bg-muted border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                                >
                                  <option value="">None</option>
                                  <option value="beta_tester">🧪 Beta Tester</option>
                                  <option value="referrer">🤝 Referrer</option>
                                </select>
                              </div>
                              {/* Category expiry */}
                              {u.userCategory && (
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-muted-foreground">Access until:</span>
                                  <select
                                    value={u.categoryExpiresAt ? 'custom' : 'suspended'}
                                    onChange={async (e) => {
                                      e.stopPropagation();
                                      let expiresAt: string | null = null;
                                      if (e.target.value !== 'suspended') {
                                        const months = parseInt(e.target.value);
                                        const d = new Date();
                                        d.setMonth(d.getMonth() + months);
                                        expiresAt = d.toISOString();
                                      }
                                      await supabase.from("profiles" as any).update({ category_expires_at: expiresAt } as any).eq("user_id", u.id);
                                      setUsers(prev => prev.map(usr => usr.id === u.id ? { ...usr, categoryExpiresAt: expiresAt } : usr));
                                      toast.success(expiresAt ? `Access set for ${e.target.value} months` : 'Set to until suspended');
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                    className="px-2 py-1 rounded-md text-xs font-bold bg-muted border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                                  >
                                    <option value="suspended">Until Suspended</option>
                                    <option value="1">1 Month</option>
                                    <option value="3">3 Months</option>
                                    <option value="6">6 Months</option>
                                    <option value="12">12 Months</option>
                                    {u.categoryExpiresAt && <option value="custom">Custom: {new Date(u.categoryExpiresAt).toLocaleDateString()}</option>}
                                  </select>
                                </div>
                              )}
                              {u.currency && (
                                <span className="px-2 py-1 rounded-md bg-muted border border-border text-muted-foreground text-xs">
                                  Currency: <span className="text-foreground font-medium">{u.currency}</span>
                                </span>
                              )}
                              {(u.preferredAssets || []).map((a) => (
                                <span key={a} className="px-2 py-1 rounded-md bg-primary/10 text-primary font-medium text-xs">
                                  {a}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        </div>
      </div>
    );
  }
};

const DetailCard = ({ icon: Icon, label, value, color }: { icon: any; label: string; value: number; color: string }) => (
  <div className="bg-card border border-border rounded-lg p-3 flex items-center gap-3">
    <Icon className={cn("w-4 h-4 shrink-0", color)} />
    <div>
      <p className="text-lg font-bold text-foreground">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  </div>
);

export default AdminDashboard;
