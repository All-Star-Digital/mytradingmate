import { useState, useEffect, useCallback } from "react";
import { Sun, Moon, User, Bell, BellOff, Target, Save, Check, KeyRound, Smile, ChevronDown, Lock, GripVertical, ArrowUp, ArrowDown, Sparkles, Library, Pencil, X, Palette, Trash2, Plus, Mail } from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import AvatarUpload from "@/components/settings/AvatarUpload";
import { useAvatar } from "@/hooks/useAvatar";
import EmojiPicker from "@/components/settings/EmojiPicker";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ASSET_OPTIONS = ["Crypto", "Shares", "ETFs", "Options", "Forex", "Commodities", "Bonds", "Other"];

const CURRENCY_OPTIONS = [
  { code: "", label: "None (use account currency)" },
  { code: "USD", label: "$ USD — US Dollar" },
  { code: "EUR", label: "€ EUR — Euro" },
  { code: "GBP", label: "£ GBP — British Pound" },
  { code: "AUD", label: "A$ AUD — Australian Dollar" },
  { code: "CAD", label: "C$ CAD — Canadian Dollar" },
  { code: "JPY", label: "¥ JPY — Japanese Yen" },
  { code: "CHF", label: "Fr CHF — Swiss Franc" },
  { code: "NZD", label: "NZ$ NZD — New Zealand Dollar" },
  { code: "SGD", label: "S$ SGD — Singapore Dollar" },
  { code: "HKD", label: "HK$ HKD — Hong Kong Dollar" },
  { code: "INR", label: "₹ INR — Indian Rupee" },
  { code: "BRL", label: "R$ BRL — Brazilian Real" },
  { code: "ZAR", label: "R ZAR — South African Rand" },
  { code: "KRW", label: "₩ KRW — South Korean Won" },
  { code: "MXN", label: "Mex$ MXN — Mexican Peso" },
];

const ASSET_EMOJIS: Record<string, string> = {
  Crypto: "🪙", Shares: "📈", ETFs: "📊", Options: "🎯",
  Forex: "💱", Commodities: "🛢️", Bonds: "📜", Other: "📦",
};

const QUOTE_COLORS = [
  { value: 'primary', label: 'Default Blue', from: 'hsl(217, 91%, 60%)', to: 'hsl(217, 91%, 50%)' },
  { value: 'red', label: 'Bright Red', from: 'hsl(0, 85%, 55%)', to: 'hsl(0, 85%, 45%)' },
  { value: 'green', label: 'Emerald', from: 'hsl(152, 70%, 45%)', to: 'hsl(152, 70%, 35%)' },
  { value: 'purple', label: 'Purple', from: 'hsl(270, 70%, 55%)', to: 'hsl(270, 70%, 45%)' },
  { value: 'orange', label: 'Sunset Orange', from: 'hsl(25, 90%, 55%)', to: 'hsl(25, 90%, 45%)' },
  { value: 'pink', label: 'Hot Pink', from: 'hsl(330, 80%, 55%)', to: 'hsl(330, 80%, 45%)' },
  { value: 'teal', label: 'Teal', from: 'hsl(180, 70%, 40%)', to: 'hsl(180, 70%, 30%)' },
  { value: 'gold', label: 'Gold', from: 'hsl(45, 90%, 50%)', to: 'hsl(45, 90%, 40%)' },
];

const DISPLAY_PAGES = [
  { value: 'budget-dashboard', label: 'Budget Dashboard' },
  { value: 'trading-dashboard', label: 'Trading Dashboard' },
  { value: 'trade-journal', label: 'Trade Journal' },
  { value: 'goals', label: 'My Goals' },
  { value: 'dca', label: 'DCA' },
  { value: 'my-accounts', label: 'My Accounts' },
  { value: 'debt-snowball', label: 'Debt Snowball' },
  { value: 'calculators', label: 'Calculators' },
];

interface CatalogueQuote {
  id: string;
  quote: string;
  color: string;
  locked: boolean;
  created_at: string;
  is_active: boolean;
}

const DEFAULT_SECTION_ORDER = ["profile-picture", "appearance", "profile", "password", "trading", "notifications", "plus-button", "my-quote"];

const FAB_OPTIONS = [
  { value: 'budget', label: '💰 Add Budget Transaction', desc: 'Opens the quick-add transaction dialog' },
  { value: 'trade-log', label: '📓 Go to Trade Log', desc: 'Navigates directly to the Trade Journal' },
] as const;

interface CollapsibleSectionProps {
  title: string;
  icon: React.ReactNode;
  emoji: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  isReordering?: boolean;
}

const CollapsibleSection = ({ title, icon, emoji, children, defaultOpen = false, onMoveUp, onMoveDown, canMoveUp, canMoveDown, isReordering }: CollapsibleSectionProps) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="flex items-center">
          {isReordering && (
            <div className="flex flex-col items-center gap-0.5 pl-2">
              <button
                onClick={onMoveUp}
                disabled={!canMoveUp}
                className="p-0.5 rounded hover:bg-muted transition-colors disabled:opacity-20"
              >
                <ArrowUp className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
              <GripVertical className="w-3.5 h-3.5 text-muted-foreground/40" />
              <button
                onClick={onMoveDown}
                disabled={!canMoveDown}
                className="p-0.5 rounded hover:bg-muted transition-colors disabled:opacity-20"
              >
                <ArrowDown className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
            </div>
          )}
          <CollapsibleTrigger className="flex-1 flex items-center justify-between p-6 cursor-pointer hover:bg-muted/50 transition-colors">
            <div className="flex items-center gap-2">
              {icon}
              <h3 className="font-semibold text-foreground">{emoji} {title}</h3>
            </div>
            <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
          <div className="px-6 pb-6 space-y-4">
            {children}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
};

interface AccountSettingsProps {
  onDefaultCurrencyChange?: (currency: string) => void;
}

const AccountSettings = ({ onDefaultCurrencyChange }: AccountSettingsProps = {}) => {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const { setAvatarUrl: setGlobalAvatarUrl, refreshAvatar } = useAvatar();

  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [defaultRisk, setDefaultRisk] = useState("2");
  const [preferredAssets, setPreferredAssets] = useState<string[]>([]);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [emailReminders, setEmailReminders] = useState(true);
  const [emailWeeklySummary, setEmailWeeklySummary] = useState(true);
  const [emailSupportReplies, setEmailSupportReplies] = useState(true);
  const [emailWelcome, setEmailWelcome] = useState(true);
  const [emailDripCampaign, setEmailDripCampaign] = useState(true);
  const [defaultCurrency, setDefaultCurrency] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState<Date | undefined>(undefined);
  const [gender, setGender] = useState("");
  const [customGender, setCustomGender] = useState("");
  const [profilePictureLocked, setProfilePictureLocked] = useState(false);
  const [appearanceLocked, setAppearanceLocked] = useState(false);
  const [profileLocked, setProfileLocked] = useState(false);
  const [tradingDefaultsLocked, setTradingDefaultsLocked] = useState(false);
  const [sectionOrder, setSectionOrder] = useState<string[]>(DEFAULT_SECTION_ORDER);
  const [isReordering, setIsReordering] = useState(false);
  const [fabAction, setFabAction] = useState<'budget' | 'trade-log'>('budget');
  const [fabLocked, setFabLocked] = useState(false);

  // My Quote state
  const [quoteCatalogue, setQuoteCatalogue] = useState<CatalogueQuote[]>([]);
  const [quoteDisplayMode, setQuoteDisplayMode] = useState<'daily' | 'manual'>('manual');
  const [quoteDisplayPages, setQuoteDisplayPages] = useState<string[]>(['budget-dashboard']);
  const [quoteLocked, setQuoteLocked] = useState(false);
  const [newQuoteText, setNewQuoteText] = useState('');
  const [newQuoteColor, setNewQuoteColor] = useState('primary');
  const [showQuoteForm, setShowQuoteForm] = useState(false);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("display_name, default_risk_percent, preferred_assets, notifications_enabled, avatar_url, default_currency, date_of_birth, gender, email_reminders, email_weekly_summary, email_support_replies, email_welcome, email_drip_campaign")
        .eq("user_id", user.id)
        .single();
      if (data) {
        setDisplayName((data as any).display_name || "");
        // Resolve avatar path to signed URL if it's a storage path (not a full URL)
        const rawAvatar = (data as any).avatar_url || "";
        if (rawAvatar && !rawAvatar.startsWith("http")) {
          const { data: signedData } = await supabase.storage
            .from("avatars")
            .createSignedUrl(rawAvatar, 3600);
          setAvatarUrl(signedData?.signedUrl || "");
        } else {
          setAvatarUrl(rawAvatar);
        }
        setDefaultRisk(String((data as any).default_risk_percent ?? 2));
        setPreferredAssets((data as any).preferred_assets || []);
        setNotificationsEnabled((data as any).notifications_enabled ?? true);
        setEmailReminders((data as any).email_reminders ?? true);
        setEmailWeeklySummary((data as any).email_weekly_summary ?? true);
        setEmailSupportReplies((data as any).email_support_replies ?? true);
        setEmailWelcome((data as any).email_welcome ?? true);
        setEmailDripCampaign((data as any).email_drip_campaign ?? true);
        setDefaultCurrency((data as any).default_currency || "");
        // Lock trading defaults if currency and risk are already set
        if ((data as any).default_currency && (data as any).preferred_assets?.length > 0) {
          setTradingDefaultsLocked(true);
        }
        if ((data as any).date_of_birth) {
          setDateOfBirth(new Date((data as any).date_of_birth + "T00:00:00"));
        }
        if ((data as any).gender) {
          const g = (data as any).gender;
          if (g === "male" || g === "female") {
            setGender(g);
          } else {
            setGender("custom");
            setCustomGender(g);
          }
        }
        // Lock profile section if display name, DOB, and gender are all set
        if ((data as any).display_name && (data as any).date_of_birth && (data as any).gender) {
          setProfileLocked(true);
        }
        // Lock profile picture if avatar is set
        if ((data as any).avatar_url) {
          setProfilePictureLocked(true);
        }
        // Appearance is always set (theme), lock it on load
        setAppearanceLocked(true);
      }
      // Load quote data
      const [quoteRes, catRes] = await Promise.all([
        supabase.from('user_quotes').select('*').eq('user_id', user.id).maybeSingle(),
        supabase.from('quote_catalogue' as any).select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      ]);
      if (quoteRes.data) {
        setQuoteDisplayMode((quoteRes.data as any).display_mode || 'manual');
        setQuoteDisplayPages((quoteRes.data as any).display_pages || ['budget-dashboard']);
        if ((quoteRes.data as any).quote) setQuoteLocked(true);
      }
      if (catRes.data) setQuoteCatalogue(catRes.data as any);

      // Load saved section order from localStorage
      const savedOrder = localStorage.getItem(`profile-section-order-${user.id}`);
      if (savedOrder) {
        try {
          const parsed = JSON.parse(savedOrder);
          const valid = parsed.filter((s: string) => DEFAULT_SECTION_ORDER.includes(s));
          const missing = DEFAULT_SECTION_ORDER.filter(s => !parsed.includes(s));
          if (valid.length > 0) setSectionOrder([...valid, ...missing]);
        } catch {}
      }
      // Load FAB action preference
      const savedFab = localStorage.getItem(`fab-action-${user.id}`);
      if (savedFab === 'budget' || savedFab === 'trade-log') {
        setFabAction(savedFab);
        setFabLocked(true);
      }
      setLoaded(true);
    };
    load();
  }, [user]);

  const moveSection = useCallback((index: number, direction: "up" | "down") => {
    setSectionOrder(prev => {
      const newOrder = [...prev];
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= newOrder.length) return prev;
      [newOrder[index], newOrder[targetIndex]] = [newOrder[targetIndex], newOrder[index]];
      if (user) {
        localStorage.setItem(`profile-section-order-${user.id}`, JSON.stringify(newOrder));
      }
      return newOrder;
    });
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: displayName,
        default_risk_percent: parseFloat(defaultRisk) || 2,
        preferred_assets: preferredAssets,
        notifications_enabled: notificationsEnabled,
        default_currency: defaultCurrency,
        date_of_birth: dateOfBirth ? format(dateOfBirth, "yyyy-MM-dd") : null,
        gender: gender === "custom" ? customGender : gender,
        email_reminders: emailReminders,
        email_weekly_summary: emailWeeklySummary,
        email_support_replies: emailSupportReplies,
        email_welcome: emailWelcome,
        email_drip_campaign: emailDripCampaign,
      } as any)
      .eq("user_id", user.id);

    setSaving(false);
    if (error) {
      toast.error("Failed to save settings");
    } else {
      setSaved(true);
      toast.success("✅ Settings saved!");
      refreshAvatar();
      setTimeout(() => setSaved(false), 2000);
      // Notify parent about currency change
      if (defaultCurrency && onDefaultCurrencyChange) {
        onDefaultCurrencyChange(defaultCurrency);
      }
      // Lock sections after save if values are set
      if (defaultCurrency && preferredAssets.length > 0) {
        setTradingDefaultsLocked(true);
      }
      const genderSet = gender === "male" || gender === "female" || (gender === "custom" && customGender.trim());
      if (displayName && dateOfBirth && genderSet) {
        setProfileLocked(true);
      }
      if (avatarUrl) {
        setProfilePictureLocked(true);
      }
      setAppearanceLocked(true);
      // Save FAB action preference
      if (user) {
        localStorage.setItem(`fab-action-${user.id}`, fabAction);
        setFabLocked(true);
      }
    }
  };

  const toggleAsset = (asset: string) => {
    setPreferredAssets((prev) =>
      prev.includes(asset) ? prev.filter((a) => a !== asset) : [...prev, asset]
    );
  };

  const insertEmojiToName = (emoji: string) => {
    setDisplayName((prev) => prev + emoji);
  };

  // Quote helpers
  const saveQuoteSettings = async (mode: string, pages: string[]) => {
    if (!user) return;
    await supabase.from('user_quotes').upsert({
      user_id: user.id,
      display_mode: mode,
      display_pages: pages,
      updated_at: new Date().toISOString(),
    } as any, { onConflict: 'user_id' });
  };

  const handleAddQuote = async () => {
    if (!newQuoteText.trim() || !user) return;
    const quoteText = newQuoteText.trim();

    // Save to catalogue
    const { data: newEntry } = await (supabase.from('quote_catalogue' as any) as any)
      .insert({ user_id: user.id, quote: quoteText, color: newQuoteColor, locked: true, is_active: true })
      .select().single();

    // Deactivate others
    if (newEntry) {
      await (supabase.from('quote_catalogue' as any) as any)
        .update({ is_active: false })
        .eq('user_id', user.id)
        .neq('id', newEntry.id);
      setQuoteCatalogue(prev => [{ ...newEntry, is_active: true }, ...prev.map(q => ({ ...q, is_active: false }))]);
    }

    // Save to user_quotes as active
    await supabase.from('user_quotes').upsert({
      user_id: user.id,
      use_custom_quote: true,
      quote: quoteText,
      color: newQuoteColor,
      display_mode: quoteDisplayMode,
      display_pages: quoteDisplayPages,
      updated_at: new Date().toISOString(),
    } as any, { onConflict: 'user_id' });

    setNewQuoteText('');
    setNewQuoteColor('primary');
    setShowQuoteForm(false);
    setQuoteLocked(true);
    toast.success('Quote saved to catalogue! 📚');
  };

  const activateQuote = async (q: CatalogueQuote) => {
    if (!user) return;
    await (supabase.from('quote_catalogue' as any) as any).update({ is_active: false }).eq('user_id', user.id);
    await (supabase.from('quote_catalogue' as any) as any).update({ is_active: true }).eq('id', q.id);
    setQuoteCatalogue(prev => prev.map(x => ({ ...x, is_active: x.id === q.id })));
    await supabase.from('user_quotes').upsert({
      user_id: user.id,
      use_custom_quote: true,
      quote: q.quote,
      color: q.color,
      display_mode: quoteDisplayMode,
      display_pages: quoteDisplayPages,
      updated_at: new Date().toISOString(),
    } as any, { onConflict: 'user_id' });
    toast.success('Quote activated!');
  };

  const deleteQuote = async (id: string) => {
    if (!user) return;
    await (supabase.from('quote_catalogue' as any) as any).delete().eq('id', id);
    setQuoteCatalogue(prev => prev.filter(q => q.id !== id));
    toast.success('Quote removed');
  };

  const handleDisplayModeChange = async (mode: 'daily' | 'manual') => {
    setQuoteDisplayMode(mode);
    await saveQuoteSettings(mode, quoteDisplayPages);
  };

  const toggleDisplayPage = async (page: string) => {
    const newPages = quoteDisplayPages.includes(page)
      ? quoteDisplayPages.filter(p => p !== page)
      : [...quoteDisplayPages, page];
    setQuoteDisplayPages(newPages);
    await saveQuoteSettings(quoteDisplayMode, newPages);
  };

  if (!loaded) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">⏳ Loading settings...</p>
      </div>
    );
  }

  const sectionMap: Record<string, React.ReactNode> = {
    "profile-picture": (
      <CollapsibleSection
        key="profile-picture"
        title="Profile Picture"
        icon={null}
        emoji="🖼️"
        defaultOpen={true}
        isReordering={isReordering}
        canMoveUp={sectionOrder.indexOf("profile-picture") > 0}
        canMoveDown={sectionOrder.indexOf("profile-picture") < sectionOrder.length - 1}
        onMoveUp={() => moveSection(sectionOrder.indexOf("profile-picture"), "up")}
        onMoveDown={() => moveSection(sectionOrder.indexOf("profile-picture"), "down")}
      >
        {profilePictureLocked ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 bg-muted/50 border border-border rounded-lg px-4 py-3">
              <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="flex items-center gap-3">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="w-10 h-10 rounded-full object-cover border border-border" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-lg">
                    {displayName ? displayName.charAt(0).toUpperCase() : "👤"}
                  </div>
                )}
                <span className="text-sm text-foreground">Profile picture set</span>
              </div>
            </div>
            <button
              onClick={() => setProfilePictureLocked(false)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/20 transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Unlock to Edit
            </button>
          </div>
        ) : (
          user && (
            <AvatarUpload
              userId={user.id}
              avatarUrl={avatarUrl}
              displayName={displayName}
              onAvatarChange={(url) => { setAvatarUrl(url); setGlobalAvatarUrl(url); }}
            />
          )
        )}
      </CollapsibleSection>
    ),
    "appearance": (
      <CollapsibleSection
        key="appearance"
        title="Appearance"
        icon={theme === "dark" ? <Moon className="w-5 h-5 text-primary" /> : <Sun className="w-5 h-5 text-primary" />}
        emoji="🎨"
        isReordering={isReordering}
        canMoveUp={sectionOrder.indexOf("appearance") > 0}
        canMoveDown={sectionOrder.indexOf("appearance") < sectionOrder.length - 1}
        onMoveUp={() => moveSection(sectionOrder.indexOf("appearance"), "up")}
        onMoveDown={() => moveSection(sectionOrder.indexOf("appearance"), "down")}
      >
        {appearanceLocked ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 bg-muted/50 border border-border rounded-lg px-4 py-3">
              <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="text-sm text-foreground">
                {theme === "dark" ? "🌙 Dark Mode" : "☀️ Light Mode"}
              </span>
            </div>
            <button
              onClick={() => setAppearanceLocked(false)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/20 transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Unlock to Edit
            </button>
          </div>
        ) : (
          <div className="flex gap-3">
            <button
              onClick={() => setTheme("light")}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-medium transition-all border ${
                theme === "light"
                  ? "bg-primary/10 border-primary/30 text-primary"
                  : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
              }`}
            >
              ☀️ Light
            </button>
            <button
              onClick={() => setTheme("dark")}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-medium transition-all border ${
                theme === "dark"
                  ? "bg-primary/10 border-primary/30 text-primary"
                  : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
              }`}
            >
              🌙 Dark
            </button>
          </div>
        )}
      </CollapsibleSection>
    ),
    "profile": (
      <CollapsibleSection
        key="profile"
        title="Profile"
        icon={<User className="w-5 h-5 text-primary" />}
        emoji="👤"
        isReordering={isReordering}
        canMoveUp={sectionOrder.indexOf("profile") > 0}
        canMoveDown={sectionOrder.indexOf("profile") < sectionOrder.length - 1}
        onMoveUp={() => moveSection(sectionOrder.indexOf("profile"), "up")}
        onMoveDown={() => moveSection(sectionOrder.indexOf("profile"), "down")}
      >
        {profileLocked ? (
          <div className="space-y-3">
            <div className="bg-muted/50 border border-border rounded-lg px-4 py-3 space-y-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-foreground font-medium">Profile Details</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-foreground pl-6">
                <span>✏️ <strong>{displayName || "Not set"}</strong></span>
                <span className="text-muted-foreground">•</span>
                <span>📧 {user?.email || ""}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-foreground pl-6">
                <span>📅 {dateOfBirth ? format(dateOfBirth, "PPP") : "Not set"}</span>
                <span className="text-muted-foreground">•</span>
                <span className={cn(
                  gender === "male" ? "text-blue-500" : gender === "female" ? "text-pink-500" : "text-purple-500"
                )}>
                  {gender === "male" ? "♂️ Male" : gender === "female" ? "♀️ Female" : gender === "custom" ? `🌈 ${customGender || "Custom"}` : "Not set"}
                </span>
              </div>
            </div>
            <button
              onClick={() => setProfileLocked(false)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/20 transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Unlock to Edit
            </button>
          </div>
        ) : (
          <>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">✏️ Display Name</label>
              <div className="relative">
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your display name (add emojis! 🚀)"
                  className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 pr-10 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-primary/10 transition-colors"
                >
                  <Smile className="w-4 h-4 text-muted-foreground hover:text-primary" />
                </button>
                {showEmojiPicker && (
                  <EmojiPicker
                    onSelect={insertEmojiToName}
                    onClose={() => setShowEmojiPicker(false)}
                  />
                )}
              </div>
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">📧 Email</label>
              <input
                value={user?.email || ""}
                disabled
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground/60 text-sm disabled:cursor-not-allowed"
              />
              <p className="text-xs text-muted-foreground mt-1">🔒 Email cannot be changed</p>
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">🎂 Date of Birth</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal bg-muted border-border",
                      !dateOfBirth && "text-muted-foreground"
                    )}
                  >
                    <span className="mr-2">📅</span>
                    {dateOfBirth ? format(dateOfBirth, "PPP") : "Select your date of birth"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={dateOfBirth}
                    onSelect={setDateOfBirth}
                    disabled={(date) => date > new Date() || date < new Date("1900-01-01")}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                    captionLayout="dropdown-buttons"
                    fromYear={1940}
                    toYear={new Date().getFullYear()}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-2">⚧ Gender</label>
              <div className="flex gap-3">
                <button
                  onClick={() => setGender("male")}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-full text-sm font-medium transition-all border",
                    gender === "male"
                      ? "bg-blue-500/15 border-blue-500/40 text-blue-500"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-blue-500/20"
                  )}
                >
                  ♂️ Male
                </button>
                <button
                  onClick={() => setGender("female")}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-full text-sm font-medium transition-all border",
                    gender === "female"
                      ? "bg-pink-500/15 border-pink-500/40 text-pink-500"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-pink-500/20"
                  )}
                >
                  ♀️ Female
                </button>
                <button
                  onClick={() => setGender("custom")}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-full text-sm font-medium transition-all border",
                    gender === "custom"
                      ? "bg-purple-500/15 border-purple-500/40 text-purple-500"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-purple-500/20"
                  )}
                >
                  🌈 Custom
                </button>
              </div>
              {gender === "custom" && (
                <input
                  type="text"
                  placeholder="Enter your preference..."
                  value={customGender}
                  onChange={(e) => setCustomGender(e.target.value)}
                  maxLength={50}
                  className="mt-3 w-full px-4 py-2.5 rounded-lg bg-muted border border-border text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                />
              )}
            </div>
          </>
        )}
      </CollapsibleSection>
    ),
    "password": (
      <CollapsibleSection
        key="password"
        title="Change Password"
        icon={<KeyRound className="w-5 h-5 text-primary" />}
        emoji="🔐"
        defaultOpen={false}
        isReordering={isReordering}
        canMoveUp={sectionOrder.indexOf("password") > 0}
        canMoveDown={sectionOrder.indexOf("password") < sectionOrder.length - 1}
        onMoveUp={() => moveSection(sectionOrder.indexOf("password"), "up")}
        onMoveDown={() => moveSection(sectionOrder.indexOf("password"), "down")}
      >
        <div>
          <label className="text-sm text-muted-foreground block mb-1.5">🔑 New Password</label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Enter new password"
            className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
          />
          {newPassword && (() => {
            const hasLength = newPassword.length >= 8;
            const hasUpper = /[A-Z]/.test(newPassword);
            const hasLower = /[a-z]/.test(newPassword);
            const hasNumber = /[0-9]/.test(newPassword);
            const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
            const score = [hasLength, hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;
            const level = score <= 2 ? "Weak" : score <= 3 ? "Medium" : "Strong";
            const color = level === "Weak" ? "bg-destructive" : level === "Medium" ? "bg-yellow-500" : "bg-profit";
            const textColor = level === "Weak" ? "text-destructive" : level === "Medium" ? "text-yellow-500" : "text-profit";
            const width = level === "Weak" ? "w-1/3" : level === "Medium" ? "w-2/3" : "w-full";
            const levelEmoji = level === "Weak" ? "😟" : level === "Medium" ? "😐" : "💪";
            return (
              <div className="mt-2 space-y-1.5">
                <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                  <div className={`h-full ${color} ${width} rounded-full transition-all duration-300`} />
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-medium ${textColor}`}>{levelEmoji} {level}</span>
                  <span className="text-xs text-muted-foreground">
                    {!hasLength && "8+ chars • "}{!hasUpper && "uppercase • "}{!hasNumber && "number • "}{!hasSpecial && "symbol"}
                    {hasLength && hasUpper && hasNumber && hasSpecial && "🎉 Great password!"}
                  </span>
                </div>
              </div>
            );
          })()}
        </div>
        <div>
          <label className="text-sm text-muted-foreground block mb-1.5">🔁 Confirm New Password</label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
          />
        </div>
        <button
          onClick={async () => {
            if (!newPassword || newPassword.length < 6) {
              toast.error("Password must be at least 6 characters");
              return;
            }
            if (newPassword !== confirmPassword) {
              toast.error("Passwords do not match");
              return;
            }
            setChangingPassword(true);
            const { error } = await supabase.auth.updateUser({ password: newPassword });
            setChangingPassword(false);
            if (error) {
              toast.error(error.message || "Failed to change password");
            } else {
              toast.success("🔐 Password changed successfully!");
              setNewPassword("");
              setConfirmPassword("");
              await supabase
                .from("profiles")
                .update({ last_password_changed_at: new Date().toISOString() } as any)
                .eq("user_id", user!.id);
            }
          }}
          disabled={changingPassword || !newPassword || !confirmPassword}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <KeyRound className="w-4 h-4" />
          {changingPassword ? "Changing..." : "🔐 Change Password"}
        </button>
      </CollapsibleSection>
    ),
    "trading": (
      <CollapsibleSection
        key="trading"
        title="Trading Defaults"
        icon={<Target className="w-5 h-5 text-primary" />}
        emoji="📐"
        isReordering={isReordering}
        canMoveUp={sectionOrder.indexOf("trading") > 0}
        canMoveDown={sectionOrder.indexOf("trading") < sectionOrder.length - 1}
        onMoveUp={() => moveSection(sectionOrder.indexOf("trading"), "up")}
        onMoveDown={() => moveSection(sectionOrder.indexOf("trading"), "down")}
      >
        {tradingDefaultsLocked ? (
          <div className="space-y-3">
            <div className="bg-muted/50 border border-border rounded-lg px-4 py-3 space-y-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-foreground font-medium">Trading Defaults</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-foreground pl-6">
                <span>⚠️ Risk: <strong>{defaultRisk}%</strong></span>
                <span className="text-muted-foreground">•</span>
                <span>💱 Currency: <strong>{defaultCurrency || "Per account"}</strong></span>
              </div>
              {preferredAssets.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pl-6">
                  {preferredAssets.map(a => (
                    <span key={a} className="px-2 py-0.5 bg-primary/10 border border-primary/20 rounded text-xs text-primary font-medium">
                      {ASSET_EMOJIS[a] || "📦"} {a}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={() => setTradingDefaultsLocked(false)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/20 transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Unlock to Edit
            </button>
          </div>
        ) : (
          <>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">⚠️ Default Risk per Trade (%)</label>
              <input
                type="number"
                value={defaultRisk}
                onChange={(e) => setDefaultRisk(e.target.value)}
                placeholder="2"
                min="0.1"
                max="100"
                step="0.1"
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">💱 Default Currency (optional)</label>
              <select
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value)}
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all [&>option]:bg-card [&>option]:text-foreground"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-1">Sets default currency for new accounts. Leave blank to choose per account.</p>
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-2">🏷️ Preferred Asset Types</label>
              <div className="flex flex-wrap gap-2">
                {ASSET_OPTIONS.map((asset) => (
                  <button
                    key={asset}
                    onClick={() => toggleAsset(asset)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                      preferredAssets.includes(asset)
                        ? "bg-primary/10 border-primary/30 text-primary"
                        : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
                    }`}
                  >
                    {ASSET_EMOJIS[asset] || "📦"} {asset}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </CollapsibleSection>
    ),
    "notifications": (
      <CollapsibleSection
        key="notifications"
        title="Notifications & Email Preferences"
        icon={<Bell className="w-5 h-5 text-primary" />}
        emoji="🔔"
        isReordering={isReordering}
        canMoveUp={sectionOrder.indexOf("notifications") > 0}
        canMoveDown={sectionOrder.indexOf("notifications") < sectionOrder.length - 1}
        onMoveUp={() => moveSection(sectionOrder.indexOf("notifications"), "up")}
        onMoveDown={() => moveSection(sectionOrder.indexOf("notifications"), "down")}
      >
        {/* Push notifications toggle */}
        <button
          onClick={() => setNotificationsEnabled(!notificationsEnabled)}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all border ${
            notificationsEnabled
              ? "bg-primary/10 border-primary/30 text-primary"
              : "bg-muted border-border text-muted-foreground"
          }`}
        >
          {notificationsEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
          <span className="flex-1 text-left">
            {notificationsEnabled ? "🔔 Push notifications enabled" : "🔕 Push notifications disabled"}
          </span>
          <div className={`w-10 h-5 rounded-full transition-all relative ${notificationsEnabled ? "bg-primary" : "bg-border"}`}>
            <div className={`w-4 h-4 rounded-full bg-background absolute top-0.5 transition-all ${notificationsEnabled ? "left-5.5" : "left-0.5"}`} />
          </div>
        </button>

        {/* Email preferences */}
        <div className="mt-4">
          <h4 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
            <Mail className="w-4 h-4 text-primary" /> Email Notifications
          </h4>
          <p className="text-xs text-muted-foreground mb-4">Choose which emails you'd like to receive from My Trading Mate.</p>
          <div className="space-y-3">
            {[
              { key: 'reminders', label: '⏰ Reminders', desc: 'DCA contributions & goal reminders', value: emailReminders, setter: setEmailReminders, from: 'alerts@' },
              { key: 'weekly', label: '📈 Weekly Summary', desc: 'Your weekly streak & goal progress report', value: emailWeeklySummary, setter: setEmailWeeklySummary, from: 'alerts@' },
              { key: 'support', label: '💬 Support Replies', desc: 'Responses to your contact submissions', value: emailSupportReplies, setter: setEmailSupportReplies, from: 'support@' },
              { key: 'drip', label: '🚀 Trial Tips', desc: 'Helpful tips during your trial period', value: emailDripCampaign, setter: setEmailDripCampaign, from: 'hello@' },
            ].map(item => (
              <button
                key={item.key}
                onClick={() => item.setter(!item.value)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all border text-left",
                  item.value
                    ? "bg-primary/5 border-primary/20"
                    : "bg-muted/50 border-border opacity-60"
                )}
              >
                <div className={cn(
                  "w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors",
                  item.value ? "bg-primary border-primary" : "border-muted-foreground/30"
                )}>
                  {item.value && <Check className="w-3 h-3 text-primary-foreground" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground">{item.label}</p>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground shrink-0">{item.from}</span>
              </button>
            ))}
          </div>
        </div>
      </CollapsibleSection>
    ),
    "plus-button": (
      <CollapsibleSection
        key="plus-button"
        title="Plus Button Action"
        icon={<Plus className="w-5 h-5 text-primary" />}
        emoji="➕"
        isReordering={isReordering}
        canMoveUp={sectionOrder.indexOf("plus-button") > 0}
        canMoveDown={sectionOrder.indexOf("plus-button") < sectionOrder.length - 1}
        onMoveUp={() => moveSection(sectionOrder.indexOf("plus-button"), "up")}
        onMoveDown={() => moveSection(sectionOrder.indexOf("plus-button"), "down")}
      >
        {fabLocked ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 bg-muted/50 border border-border rounded-lg px-4 py-3">
              <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="text-sm text-foreground">
                {fabAction === 'budget' ? '💰 Add Budget Transaction' : '📓 Go to Trade Log'}
              </span>
            </div>
            <button
              onClick={() => setFabLocked(false)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/20 transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Unlock to Edit
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Choose what happens when you tap the <strong>+</strong> button in the bottom-right corner.</p>
            {FAB_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setFabAction(opt.value)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all border text-left",
                  fabAction === opt.value
                    ? "bg-primary/10 border-primary/30 ring-2 ring-primary/20"
                    : "bg-muted/50 border-border hover:border-primary/20"
                )}
              >
                <div className={cn(
                  "w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors",
                  fabAction === opt.value ? "bg-primary border-primary" : "border-muted-foreground/30"
                )}>
                  {fabAction === opt.value && <Check className="w-3 h-3 text-primary-foreground" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground">{opt.label}</p>
                  <p className="text-xs text-muted-foreground">{opt.desc}</p>
                </div>
              </button>
            ))}
            <p className="text-xs text-muted-foreground">💡 Hit <strong>Save Settings</strong> below to apply your choice.</p>
          </div>
        )}
      </CollapsibleSection>
    ),
    "my-quote": (
      <CollapsibleSection
        key="my-quote"
        title="My Quote"
        icon={<Sparkles className="w-5 h-5 text-primary" />}
        emoji="💬"
        isReordering={isReordering}
        canMoveUp={sectionOrder.indexOf("my-quote") > 0}
        canMoveDown={sectionOrder.indexOf("my-quote") < sectionOrder.length - 1}
        onMoveUp={() => moveSection(sectionOrder.indexOf("my-quote"), "up")}
        onMoveDown={() => moveSection(sectionOrder.indexOf("my-quote"), "down")}
      >
        {quoteLocked ? (
          <div className="space-y-3">
            <div className="bg-muted/50 border border-border rounded-lg px-4 py-3 space-y-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-foreground font-medium">Quote Settings</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-foreground pl-6">
                <span>🔄 Mode: <strong>{quoteDisplayMode === 'daily' ? 'Change Daily' : 'Manual'}</strong></span>
                <span className="text-muted-foreground">•</span>
                <span>📄 {quoteDisplayPages.length} page{quoteDisplayPages.length !== 1 ? 's' : ''} selected</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-foreground pl-6">
                <span>📚 {quoteCatalogue.length} quote{quoteCatalogue.length !== 1 ? 's' : ''} in catalogue</span>
                {(() => {
                  const active = quoteCatalogue.find(q => q.is_active);
                  if (active) return <span className="text-muted-foreground truncate max-w-[200px]">• Active: "{active.quote.slice(0, 30)}..."</span>;
                  return null;
                })()}
              </div>
            </div>
            <button
              onClick={() => setQuoteLocked(false)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/20 transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Unlock to Edit
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Display Mode */}
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground block font-medium">🔄 Quote Rotation</label>
              <div className="flex gap-2">
                <button
                  onClick={() => handleDisplayModeChange('daily')}
                  className={cn(
                    "flex-1 px-3 py-2.5 rounded-lg text-sm font-medium transition-all border text-center",
                    quoteDisplayMode === 'daily'
                      ? "bg-primary/10 border-primary/30 text-primary"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
                  )}
                >
                  📅 Change Daily
                </button>
                <button
                  onClick={() => handleDisplayModeChange('manual')}
                  className={cn(
                    "flex-1 px-3 py-2.5 rounded-lg text-sm font-medium transition-all border text-center",
                    quoteDisplayMode === 'manual'
                      ? "bg-primary/10 border-primary/30 text-primary"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
                  )}
                >
                  ✋ Manual
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                {quoteDisplayMode === 'daily'
                  ? 'A random quote from your catalogue will display each day.'
                  : 'Your active quote stays until you manually change it.'}
              </p>
            </div>

            {/* Display Pages */}
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground block font-medium">📄 Show Quote On</label>
              <div className="space-y-2">
                {DISPLAY_PAGES.map(page => (
                  <div key={page.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={`page-${page.value}`}
                      checked={quoteDisplayPages.includes(page.value)}
                      onCheckedChange={() => toggleDisplayPage(page.value)}
                    />
                    <Label htmlFor={`page-${page.value}`} className="text-sm cursor-pointer">{page.label}</Label>
                  </div>
                ))}
              </div>
            </div>

            {/* Add New Quote */}
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground block font-medium">✍️ Create Quote</label>
              {!showQuoteForm ? (
                <Button variant="outline" size="sm" className="w-full gap-2 border-dashed" onClick={() => setShowQuoteForm(true)}>
                  <Plus className="h-3.5 w-3.5" /> Add New Quote
                </Button>
              ) : (
                <div className="p-4 rounded-lg border border-border bg-muted/20 space-y-3">
                  <Textarea
                    value={newQuoteText}
                    onChange={e => setNewQuoteText(e.target.value)}
                    placeholder="Enter your personal quote or mantra..."
                    className="resize-none"
                    rows={3}
                    autoFocus
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {QUOTE_COLORS.map(c => (
                      <button
                        key={c.value}
                        className={cn("h-7 w-7 rounded-full border-2 transition-transform", newQuoteColor === c.value ? 'border-primary scale-110' : 'border-transparent')}
                        style={{ background: c.from }}
                        onClick={() => setNewQuoteColor(c.value)}
                        title={c.label}
                      />
                    ))}
                  </div>
                  {/* Preview */}
                  {newQuoteText.trim() && (
                    <div className="p-3 rounded-lg text-white text-sm italic" style={{ background: `linear-gradient(135deg, ${QUOTE_COLORS.find(c => c.value === newQuoteColor)?.from}, ${QUOTE_COLORS.find(c => c.value === newQuoteColor)?.to})` }}>
                      "{newQuoteText.trim()}"
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Button size="sm" className="flex-1" onClick={handleAddQuote} disabled={!newQuoteText.trim()}>
                      <Check className="h-3.5 w-3.5 mr-1" /> Save to Catalogue
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { setShowQuoteForm(false); setNewQuoteText(''); }}>
                      <X className="h-3.5 w-3.5 mr-1" /> Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Catalogue */}
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground block font-medium">📚 My Quote Catalogue ({quoteCatalogue.length})</label>
              {quoteCatalogue.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No quotes saved yet. Create one above!</p>
              ) : (
                <ScrollArea className="max-h-60">
                  <div className="space-y-2 pr-1">
                    {quoteCatalogue.map(q => (
                      <div key={q.id} className={cn("p-3 rounded-lg border transition-all group/quote", q.is_active ? "ring-2 ring-primary border-primary/30" : "border-border hover:border-primary/20")}>
                        <div className="flex items-start gap-2">
                          <div className="h-4 w-4 rounded-full shrink-0 mt-0.5" style={{ background: (QUOTE_COLORS.find(c => c.value === q.color) || QUOTE_COLORS[0]).from }} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium italic leading-snug">"{q.quote}"</p>
                            <div className="flex items-center gap-2 mt-1.5">
                              <Lock className="h-3 w-3 text-muted-foreground" />
                              <span className="text-[10px] text-muted-foreground">{format(new Date(q.created_at), 'MMM d, yyyy')}</span>
                              {q.is_active && <Badge variant="secondary" className="text-[9px] h-4 px-1.5">Active</Badge>}
                            </div>
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover/quote:opacity-100 transition-opacity">
                            {!q.is_active && (
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => activateQuote(q)} title="Set as active">
                                <Check className="h-3.5 w-3.5 text-primary" />
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => deleteQuote(q.id)} title="Delete">
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          </div>
        )}
      </CollapsibleSection>
    ),
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">✨ Customise My Profile</h2>
          <p className="text-muted-foreground text-sm mt-1">🎨 Make your trading experience uniquely yours</p>
        </div>
        <button
          onClick={() => setIsReordering(!isReordering)}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border",
            isReordering
              ? "bg-primary/10 border-primary/30 text-primary"
              : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
          )}
        >
          <GripVertical className="w-3.5 h-3.5" />
          {isReordering ? "Done" : "Reorder"}
        </button>
      </div>

      {sectionOrder.map((sectionId) => sectionMap[sectionId])}

      {/* Save Button */}
      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
      >
        {saved ? (
          <>
            <Check className="w-4 h-4" />
            ✅ Saved!
          </>
        ) : saving ? (
          "⏳ Saving..."
        ) : (
          <>
            <Save className="w-4 h-4" />
            💾 Save Settings
          </>
        )}
      </button>
    </div>
  );
};

export default AccountSettings;
