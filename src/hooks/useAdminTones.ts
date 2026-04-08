import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

export interface AdminTone {
  id: string;
  name: string;
  icon: string;
  sort_order: number;
}

export function useAdminTones() {
  const [tones, setTones] = useState<AdminTone[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTones = useCallback(async () => {
    const { data, error } = await supabase
      .from("admin_ai_tones")
      .select("id, name, icon, sort_order")
      .order("sort_order");
    if (!error && data) setTones(data as AdminTone[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchTones(); }, [fetchTones]);

  const addTone = async (name: string, icon: string) => {
    const maxOrder = tones.length > 0 ? Math.max(...tones.map(t => t.sort_order)) + 1 : 0;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("admin_ai_tones").insert({
      name: name.trim(),
      icon: icon.trim() || "🎯",
      sort_order: maxOrder,
      created_by: user.id,
    } as any);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Tone added" });
      fetchTones();
    }
  };

  const updateTone = async (id: string, name: string, icon: string) => {
    const { error } = await supabase.from("admin_ai_tones").update({ name, icon } as any).eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      fetchTones();
    }
  };

  const deleteTone = async (id: string) => {
    const { error } = await supabase.from("admin_ai_tones").delete().eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Tone deleted" });
      fetchTones();
    }
  };

  return { tones, loading, addTone, updateTone, deleteTone, refetch: fetchTones };
}
