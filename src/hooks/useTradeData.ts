import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Trade, CapitalAdjustment } from "@/pages/Index";

export function useTradeData() {
  const { user } = useAuth();
  const [trades, setTrades] = useState<Trade[]>([]);
  const [capitalAdjustments, setCapitalAdjustments] = useState<CapitalAdjustment[]>([]);
  const [initialCapital, setInitialCapitalState] = useState(10000);
  const [isLocked, setIsLockedState] = useState(false);
  const [loading, setLoading] = useState(true);

  // Fetch all data on mount
  useEffect(() => {
    if (!user) return;
    const fetchAll = async () => {
      setLoading(true);

      // Capital settings
      const { data: capData } = await supabase
        .from("capital_settings")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (capData) {
        setInitialCapitalState(Number(capData.initial_capital));
        setIsLockedState(capData.is_locked);
      } else {
        // Create default capital settings
        await supabase.from("capital_settings").insert({
          user_id: user.id,
          initial_capital: 10000,
          is_locked: false,
        });
      }

      // Capital adjustments
      const { data: adjData } = await supabase
        .from("capital_adjustments")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });

      if (adjData) {
        setCapitalAdjustments(
          adjData.map((a) => ({
            id: Date.parse(a.created_at),
            type: a.type as "deposit" | "withdrawal",
            amount: Number(a.amount),
            date: a.date,
            dbId: a.id,
          }))
        );
      }

      // Trades
      const { data: tradeData } = await supabase
        .from("trades")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (tradeData) {
        setTrades(
          tradeData.map((t) => ({
            id: Date.parse(t.created_at),
            pair: t.pair,
            direction: t.direction as "Long" | "Short",
            entry: t.entry_price,
            exit: t.exit_price,
            pnl: t.pnl,
            notes: t.notes,
            date: t.trade_date,
            time: t.trade_time,
            category: (t as any).category || "Forex",
            dbId: t.id,
          }))
        );
      }

      setLoading(false);
    };
    fetchAll();
  }, [user]);

  const setInitialCapital = useCallback(async (val: number) => {
    if (!user) return;
    setInitialCapitalState(val);
    await supabase
      .from("capital_settings")
      .update({ initial_capital: val })
      .eq("user_id", user.id);
  }, [user]);

  const setIsLocked = useCallback(async (locked: boolean) => {
    if (!user) return;
    setIsLockedState(locked);
    await supabase
      .from("capital_settings")
      .update({ is_locked: locked })
      .eq("user_id", user.id);
  }, [user]);

  const addCapitalAdjustment = useCallback(async (type: "deposit" | "withdrawal", amount: number) => {
    if (!user) return;
    const date = new Date().toISOString().split("T")[0];
    const { data } = await supabase
      .from("capital_adjustments")
      .insert({ user_id: user.id, type, amount, date })
      .select()
      .single();

    if (data) {
      setCapitalAdjustments((prev) => [
        ...prev,
        { id: Date.parse(data.created_at), type: data.type as "deposit" | "withdrawal", amount: Number(data.amount), date: data.date, dbId: data.id },
      ]);
    }
  }, [user]);

  const updateCapitalAdjustment = useCallback(async (adjId: number, type: "deposit" | "withdrawal", amount: number) => {
    if (!user) return;
    const adj = capitalAdjustments.find((a) => a.id === adjId);
    if (!adj?.dbId) return;
    await supabase
      .from("capital_adjustments")
      .update({ type, amount })
      .eq("id", adj.dbId);
    setCapitalAdjustments((prev) =>
      prev.map((a) => (a.id === adjId ? { ...a, type, amount } : a))
    );
  }, [user, capitalAdjustments]);

  const deleteCapitalAdjustment = useCallback(async (adjId: number) => {
    if (!user) return;
    const adj = capitalAdjustments.find((a) => a.id === adjId);
    if (adj?.dbId) {
      await supabase.from("capital_adjustments").delete().eq("id", adj.dbId);
    }
    setCapitalAdjustments((prev) => prev.filter((a) => a.id !== adjId));
  }, [user, capitalAdjustments]);

  const addTrade = useCallback(async (trade: Omit<Trade, "id">) => {
    if (!user) return;
    const { data } = await supabase
      .from("trades")
      .insert({
        user_id: user.id,
        pair: trade.pair,
        direction: trade.direction,
        entry_price: trade.entry,
        exit_price: trade.exit,
        pnl: trade.pnl,
        notes: trade.notes,
        trade_date: trade.date,
        trade_time: trade.time,
        category: trade.category,
      })
      .select()
      .single();

    if (data) {
      setTrades((prev) => [
        {
          id: Date.parse(data.created_at),
          pair: data.pair,
          direction: data.direction as "Long" | "Short",
          entry: data.entry_price,
          exit: data.exit_price,
          pnl: data.pnl,
          notes: data.notes,
          date: data.trade_date,
          time: data.trade_time,
          category: (data as any).category || "Forex",
          dbId: data.id,
        },
        ...prev,
      ]);
    }
  }, [user]);

  const deleteTrade = useCallback(async (tradeId: number) => {
    if (!user) return;
    const trade = trades.find((t) => t.id === tradeId);
    if (trade && (trade as any).dbId) {
      await supabase.from("trades").delete().eq("id", (trade as any).dbId);
    }
    setTrades((prev) => prev.filter((t) => t.id !== tradeId));
  }, [user, trades]);

  return {
    trades,
    capitalAdjustments,
    initialCapital,
    isLocked,
    loading,
    setInitialCapital,
    setIsLocked,
    addCapitalAdjustment,
    updateCapitalAdjustment,
    deleteCapitalAdjustment,
    addTrade,
    deleteTrade,
    setTrades,
    setCapitalAdjustments,
  };
}
