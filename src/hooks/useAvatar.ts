import { useState, useEffect, createContext, useContext, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface AvatarContextType {
  avatarUrl: string;
  displayName: string;
  refreshAvatar: () => void;
  setAvatarUrl: (url: string) => void;
}

const AvatarContext = createContext<AvatarContextType>({
  avatarUrl: "",
  displayName: "",
  refreshAvatar: () => {},
  setAvatarUrl: () => {},
});

export const useAvatar = () => useContext(AvatarContext);

export { AvatarContext };

export function useAvatarProvider() {
  const { user } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState("");
  const [displayName, setDisplayName] = useState("");

  const fetchProfile = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("avatar_url, display_name")
      .eq("user_id", user.id)
      .maybeSingle();

    if (data) {
      setDisplayName(data.display_name || "");
      if (data.avatar_url && !data.avatar_url.startsWith("http")) {
        const { data: signedData } = await supabase.storage
          .from("avatars")
          .createSignedUrl(data.avatar_url, 3600);
        setAvatarUrl(signedData?.signedUrl || "");
      } else {
        setAvatarUrl(data.avatar_url || "");
      }
    }
  }, [user]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  return { avatarUrl, displayName, refreshAvatar: fetchProfile, setAvatarUrl };
}
