import { useState, useEffect } from "react";
import { KeyRound, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface PasswordChangeReminderProps {
  onGoToSettings: () => void;
}

const REMINDER_DAYS = 60;

const PasswordChangeReminder = ({ onGoToSettings }: PasswordChangeReminderProps) => {
  const { user } = useAuth();
  const [show, setShow] = useState(false);
  const [daysSince, setDaysSince] = useState(0);

  useEffect(() => {
    if (!user) return;
    const check = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("last_password_changed_at")
        .eq("user_id", user.id)
        .single();
      if (data) {
        const lastChanged = new Date((data as any).last_password_changed_at);
        const diffMs = Date.now() - lastChanged.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        setDaysSince(diffDays);
        if (diffDays >= REMINDER_DAYS) {
          const dismissed = sessionStorage.getItem("pw-reminder-dismissed");
          if (!dismissed) setShow(true);
        }
      }
    };
    check();
  }, [user]);

  if (!show) return null;

  return (
    <div className="bg-primary/10 border border-primary/20 rounded-lg px-4 py-3 flex items-center gap-3 animate-fade-in">
      <KeyRound className="w-5 h-5 text-primary shrink-0" />
      <p className="text-sm text-foreground flex-1">
        It's been <span className="font-semibold">{daysSince} days</span> since you last changed your password. We recommend updating it for security.
      </p>
      <button
        onClick={() => { onGoToSettings(); setShow(false); }}
        className="px-3 py-1.5 bg-primary text-primary-foreground rounded-md text-xs font-medium hover:opacity-90 transition-opacity shrink-0"
      >
        Change Now
      </button>
      <button
        onClick={() => { setShow(false); sessionStorage.setItem("pw-reminder-dismissed", "1"); }}
        className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export default PasswordChangeReminder;
