import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";

export type AppRole = "admin" | "moderator" | "user";

export const useUserRole = () => {
  const { user } = useAuth();
  const [roles, setRoles] = useState<AppRole[]>([]);
  // Track which user id the current roles were fetched for. This lets us derive
  // `loading` during render instead of flipping it inside an effect, which
  // avoids a race where `user` becomes set but `loading` is still false for one
  // render — that briefly made admin route guards redirect away.
  const [fetchedForUserId, setFetchedForUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setRoles([]);
      setFetchedForUserId(null);
      return;
    }

    let cancelled = false;

    const fetchRoles = async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);

      if (cancelled) return;

      if (!error && data) {
        setRoles(data.map((r) => r.role as AppRole));
      }
      setFetchedForUserId(user.id);
    };

    fetchRoles();

    return () => {
      cancelled = true;
    };
  }, [user]);

  // Derived during render: if there is a user, we are loading until roles have
  // been fetched for that exact user id. No user means nothing to load.
  const loading = user ? fetchedForUserId !== user.id : false;

  const isAdmin = !loading && roles.includes("admin");
  const isModerator = !loading && roles.includes("moderator");
  const hasRole = (role: AppRole) => !loading && roles.includes(role);

  return { roles, isAdmin, isModerator, hasRole, loading };
};
