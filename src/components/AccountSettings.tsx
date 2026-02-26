import { useState, useEffect, useCallback } from "react";
import { Sun, Moon, User, Bell, BellOff, Target, Save, Check, KeyRound, Smile, ChevronDown, Lock, GripVertical, ArrowUp, ArrowDown } from "lucide-react";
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

const DEFAULT_SECTION_ORDER = ["profile-picture", "appearance", "profile", "password", "trading", "notifications"];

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
  const [defaultCurrency, setDefaultCurrency] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState<Date | undefined>(undefined);
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [profilePictureLocked, setProfilePictureLocked] = useState(false);
  const [appearanceLocked, setAppearanceLocked] = useState(false);
  const [profileLocked, setProfileLocked] = useState(false);
  const [tradingDefaultsLocked, setTradingDefaultsLocked] = useState(false);
  const [sectionOrder, setSectionOrder] = useState<string[]>(DEFAULT_SECTION_ORDER);
  const [isReordering, setIsReordering] = useState(false);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("display_name, default_risk_percent, preferred_assets, notifications_enabled, avatar_url, default_currency, date_of_birth, gender")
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
        setDefaultCurrency((data as any).default_currency || "");
        // Lock trading defaults if currency and risk are already set
        if ((data as any).default_currency && (data as any).preferred_assets?.length > 0) {
          setTradingDefaultsLocked(true);
        }
        if ((data as any).date_of_birth) {
          setDateOfBirth(new Date((data as any).date_of_birth + "T00:00:00"));
        }
        if ((data as any).gender) {
          setGender((data as any).gender);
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
      // Load saved section order from localStorage
      const savedOrder = localStorage.getItem(`profile-section-order-${user.id}`);
      if (savedOrder) {
        try {
          const parsed = JSON.parse(savedOrder);
          if (Array.isArray(parsed) && parsed.length === DEFAULT_SECTION_ORDER.length) {
            setSectionOrder(parsed);
          }
        } catch {}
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
        gender: gender,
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
      if (displayName && dateOfBirth && gender) {
        setProfileLocked(true);
      }
      if (avatarUrl) {
        setProfilePictureLocked(true);
      }
      setAppearanceLocked(true);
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
                  gender === "male" ? "text-blue-500" : gender === "female" ? "text-pink-500" : ""
                )}>
                  {gender === "male" ? "♂️ Male" : gender === "female" ? "♀️ Female" : "Not set"}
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
              </div>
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
        title="Notifications"
        icon={<Bell className="w-5 h-5 text-primary" />}
        emoji="🔔"
        isReordering={isReordering}
        canMoveUp={sectionOrder.indexOf("notifications") > 0}
        canMoveDown={sectionOrder.indexOf("notifications") < sectionOrder.length - 1}
        onMoveUp={() => moveSection(sectionOrder.indexOf("notifications"), "up")}
        onMoveDown={() => moveSection(sectionOrder.indexOf("notifications"), "down")}
      >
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
            {notificationsEnabled ? "🔔 Notifications enabled" : "🔕 Notifications disabled"}
          </span>
          <div className={`w-10 h-5 rounded-full transition-all relative ${notificationsEnabled ? "bg-primary" : "bg-border"}`}>
            <div className={`w-4 h-4 rounded-full bg-background absolute top-0.5 transition-all ${notificationsEnabled ? "left-5.5" : "left-0.5"}`} />
          </div>
        </button>
        <p className="text-xs text-muted-foreground">
          📬 Receive DCA reminders and trade alerts via push notifications
        </p>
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
