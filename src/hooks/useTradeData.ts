import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Trade, CapitalAdjustment } from "@/pages/Index";

export interface TradingAccount {
  id: string;
  name: string;
  initialCapital: number;
  isLocked: boolean;
  bubbleColor: string;
  currency: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mapTradeRow = (t: any): Trade => ({
  id: Date.parse(t.created_at),
  pair: t.pair,
  direction: t.direction as "Long" | "Short",
  entry: t.entry_price,
  exit: t.exit_price,
  pnl: t.pnl,
  notes: t.notes,
  date: t.trade_date,
  time: t.trade_time,
  category: t.category || "Forex",
  dbId: t.id,
  stopLoss: t.stop_loss || '',
  commission: t.commission || '0',
  commissionType: (t.commission_type || 'dollar') as 'dollar' | 'percent',
  isOption: t.is_option || false,
  optionStrategy: t.option_strategy || '',
  tradeType: t.trade_type || '',
  callPut: t.call_put || '',
  expiryDate: t.expiry_date || '',
  strike1: t.strike_1 || '',
  strike2: t.strike_2 || '',
  maxProfit: t.max_profit || '',
  maxLoss: t.max_loss || '',
  tradeStatus: t.trade_status || '',
  emotionalState: t.emotional_state || '',
  selfReflection: t.self_reflection || '',
  isStaking: t.is_staking || false,
  stakingDate: t.staking_date || '',
  stakingType: t.staking_type || '',
  stakingAmount: t.staking_amount || '',
  stakingApr: t.staking_apr || '',
  stakingReturns: t.staking_returns || '',
  stakingReturnsType: t.staking_returns_type || 'dollar',
});

export function useTradeData() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<TradingAccount[]>([]);
  const [activeAccountId, setActiveAccountId] = useState<string | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [capitalAdjustments, setCapitalAdjustments] = useState<CapitalAdjustment[]>([]);
  const [loading, setLoading] = useState(true);

  const activeAccount = accounts.find((a) => a.id === activeAccountId) || null;
  const initialCapital = activeAccount?.initialCapital ?? 10000;
  const isLocked = activeAccount?.isLocked ?? false;

  // Fetch accounts on mount (own + shared)
  useEffect(() => {
    if (!user) return;
    const fetchAccounts = async () => {
      setLoading(true);
      // Fetch own accounts
      const { data } = await supabase
        .from("trading_accounts")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });

      // Fetch shared accounts (accepted shares)
      const { data: sharedData } = await supabase
        .from("account_shares")
        .select("account_id, permission")
        .eq("shared_with_email", user.email?.toLowerCase() ?? "")
        .eq("status", "accepted");

      let sharedAccounts: typeof data = [];
      if (sharedData && sharedData.length > 0) {
        const sharedIds = (sharedData as any[]).map(s => s.account_id);
        const { data: sharedAccData } = await supabase
          .from("trading_accounts")
          .select("*")
          .in("id", sharedIds);
        sharedAccounts = sharedAccData || [];
      }

      const allData = [...(data || []), ...(sharedAccounts || [])];
      if (allData.length > 0) {
        const mapped = allData.map((a) => ({
          id: a.id,
          name: a.name,
          initialCapital: Number(a.initial_capital),
          isLocked: a.is_locked,
          bubbleColor: (a as any).bubble_color || '',
          currency: (a as any).currency || 'USD',
        }));
        setAccounts(mapped);
        if (!activeAccountId || !mapped.find(m => m.id === activeAccountId)) {
          setActiveAccountId(mapped[0].id);
        }
      } else {
        setAccounts([]);
        setActiveAccountId(null);
      }
      setLoading(false);
    };
    fetchAccounts();
  }, [user]);

  // Fetch trades & adjustments when active account changes
  useEffect(() => {
    if (!user || !activeAccountId) return;
    const fetchAccountData = async () => {
      const [{ data: tradeData }, { data: adjData }] = await Promise.all([
        supabase.from("trades").select("*").eq("account_id", activeAccountId).order("created_at", { ascending: false }),
        supabase.from("capital_adjustments").select("*").eq("account_id", activeAccountId).order("created_at", { ascending: true }),
      ]);

      if (tradeData) {
        setTrades(tradeData.map(mapTradeRow));
      } else {
        setTrades([]);
      }

      if (adjData) {
        setCapitalAdjustments(adjData.map((a) => ({
          id: Date.parse(a.created_at),
          type: a.type as "deposit" | "withdrawal",
          amount: Number(a.amount),
          date: a.date,
          dbId: a.id,
          userEmail: (a as any).user_email || '',
        })));
      } else {
        setCapitalAdjustments([]);
      }
    };
    fetchAccountData();

    // Realtime subscription for live updates on shared accounts
    const tradesChannel = supabase
      .channel(`trades-${activeAccountId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'trades', filter: `account_id=eq.${activeAccountId}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setTrades((prev) => [mapTradeRow(payload.new), ...prev]);
          } else if (payload.eventType === 'DELETE') {
            setTrades((prev) => prev.filter((t) => t.dbId !== (payload.old as any).id));
          } else if (payload.eventType === 'UPDATE') {
            setTrades((prev) => prev.map((t) => t.dbId === (payload.new as any).id ? mapTradeRow(payload.new) : t));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'capital_adjustments', filter: `account_id=eq.${activeAccountId}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const a = payload.new as any;
            setCapitalAdjustments((prev) => [...prev, { id: Date.parse(a.created_at), type: a.type, amount: Number(a.amount), date: a.date, dbId: a.id }]);
          } else if (payload.eventType === 'DELETE') {
            setCapitalAdjustments((prev) => prev.filter((a) => a.dbId !== (payload.old as any).id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(tradesChannel);
    };
  }, [user, activeAccountId]);

  // Account CRUD
  const addAccount = useCallback(async (nameOrData: string | { name: string; initialCapital: number; tradingPlatform?: string; accountPurpose?: string; bubbleColor?: string; currency?: string }, capital?: number) => {
    if (!user) return;
    let name: string, cap: number, platform = '', purpose = '', color = '', currency = 'USD';
    if (typeof nameOrData === 'string') {
      name = nameOrData;
      cap = capital ?? 0;
    } else {
      name = nameOrData.name;
      cap = nameOrData.initialCapital;
      platform = nameOrData.tradingPlatform || '';
      purpose = nameOrData.accountPurpose || '';
      color = nameOrData.bubbleColor || '';
      currency = nameOrData.currency || 'USD';
    }
    const { data } = await supabase
      .from("trading_accounts")
      .insert({ user_id: user.id, name, initial_capital: cap, is_locked: false, trading_platform: platform, account_purpose: purpose, bubble_color: color, currency } as any)
      .select()
      .single();
    if (data) {
      const mapped: TradingAccount = { id: data.id, name: data.name, initialCapital: Number(data.initial_capital), isLocked: data.is_locked, bubbleColor: (data as any).bubble_color || '', currency: (data as any).currency || 'USD' };
      setAccounts((prev) => [...prev, mapped]);
      setActiveAccountId(data.id);
    }
  }, [user]);

  const renameAccount = useCallback(async (accountId: string, name: string) => {
    if (!user) return;
    await supabase.from("trading_accounts").update({ name }).eq("id", accountId);
    setAccounts((prev) => prev.map((a) => a.id === accountId ? { ...a, name } : a));
  }, [user]);

  const deleteAccount = useCallback(async (accountId: string) => {
    if (!user) return;
    await supabase.from("trading_accounts").delete().eq("id", accountId);
    setAccounts((prev) => {
      const remaining = prev.filter((a) => a.id !== accountId);
      if (activeAccountId === accountId && remaining.length > 0) {
        setActiveAccountId(remaining[0].id);
      }
      return remaining;
    });
  }, [user, activeAccountId]);

  const setInitialCapital = useCallback(async (val: number) => {
    if (!user || !activeAccountId) return;
    await supabase.from("trading_accounts").update({ initial_capital: val }).eq("id", activeAccountId);
    setAccounts((prev) => prev.map((a) => a.id === activeAccountId ? { ...a, initialCapital: val } : a));
  }, [user, activeAccountId]);

  const setIsLocked = useCallback(async (locked: boolean) => {
    if (!user || !activeAccountId) return;
    await supabase.from("trading_accounts").update({ is_locked: locked }).eq("id", activeAccountId);
    setAccounts((prev) => prev.map((a) => a.id === activeAccountId ? { ...a, isLocked: locked } : a));
  }, [user, activeAccountId]);

  const addCapitalAdjustment = useCallback(async (type: "deposit" | "withdrawal", amount: number, customDate?: string, memberEmail?: string) => {
    if (!user || !activeAccountId) return;
    const date = customDate || new Date().toISOString().split("T")[0];
    const userEmail = memberEmail || user.email || '';
    const { data } = await supabase
      .from("capital_adjustments")
      .insert({ user_id: user.id, type, amount, date, account_id: activeAccountId, user_email: userEmail } as never)
      .select()
      .single();
    if (data) {
      setCapitalAdjustments((prev) => [...prev, { id: Date.parse(data.created_at), type: data.type as "deposit" | "withdrawal", amount: Number(data.amount), date: data.date, dbId: data.id, userEmail: (data as any).user_email || '' }]);

      // Notify shared users about this transaction
      const accountName = accounts.find(a => a.id === activeAccountId)?.name || 'Account';
      const { data: shares } = await supabase
        .from("account_shares")
        .select("shared_with_user_id, owner_id")
        .eq("account_id", activeAccountId)
        .eq("status", "accepted");

      if (shares) {
        // Also get the account owner to notify them if it's a shared editor making changes
        const { data: accData } = await supabase
          .from("trading_accounts")
          .select("user_id")
          .eq("id", activeAccountId)
          .single();

        const usersToNotify = new Set<string>();
        (shares as any[]).forEach(s => {
          if (s.shared_with_user_id && s.shared_with_user_id !== user.id) usersToNotify.add(s.shared_with_user_id);
          if (s.owner_id && s.owner_id !== user.id) usersToNotify.add(s.owner_id);
        });
        if (accData && (accData as any).user_id !== user.id) usersToNotify.add((accData as any).user_id);

        const notifTitle = `${type === 'deposit' ? 'Deposit' : 'Withdrawal'} on ${accountName}`;
        const notifMessage = `${userEmail} ${type === 'deposit' ? 'deposited' : 'withdrew'} $${amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

        for (const uid of usersToNotify) {
          await supabase.rpc('create_shared_account_notification', {
            p_user_id: uid,
            p_title: notifTitle,
            p_message: notifMessage,
            p_account_id: activeAccountId,
          });
        }
      }
    }
  }, [user, activeAccountId, accounts]);

  const updateCapitalAdjustment = useCallback(async (adjId: number, type: "deposit" | "withdrawal", amount: number) => {
    if (!user) return;
    const adj = capitalAdjustments.find((a) => a.id === adjId);
    if (!adj?.dbId) return;
    await supabase.from("capital_adjustments").update({ type, amount }).eq("id", adj.dbId);
    setCapitalAdjustments((prev) => prev.map((a) => (a.id === adjId ? { ...a, type, amount } : a)));
  }, [user, capitalAdjustments]);

  const deleteCapitalAdjustment = useCallback(async (adjId: number) => {
    if (!user) return;
    const adj = capitalAdjustments.find((a) => a.id === adjId);
    if (adj?.dbId) {
      await supabase.from("capital_adjustments").delete().eq("id", adj.dbId);
    }
    setCapitalAdjustments((prev) => prev.filter((a) => a.id !== adjId));
  }, [user, capitalAdjustments]);

  const addTrade = useCallback(async (trade: Omit<Trade, "id"> & { accountId?: string }) => {
    if (!user) return;
    const targetAccountId = trade.accountId || activeAccountId;
    if (!targetAccountId) return;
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
        account_id: targetAccountId,
        stop_loss: trade.stopLoss || '',
        commission: trade.commission || '0',
        commission_type: trade.commissionType || 'dollar',
        is_option: trade.isOption || false,
        option_strategy: trade.optionStrategy || '',
        trade_type: trade.tradeType || '',
        call_put: trade.callPut || '',
        expiry_date: trade.expiryDate || null,
        strike_1: trade.strike1 || '',
        strike_2: trade.strike2 || '',
        max_profit: trade.maxProfit || '',
        max_loss: trade.maxLoss || '',
        trade_status: trade.tradeStatus || '',
        emotional_state: trade.emotionalState || '',
        self_reflection: trade.selfReflection || '',
        is_staking: trade.isStaking || false,
        staking_date: trade.stakingDate || null,
        staking_type: trade.stakingType || '',
        staking_amount: trade.stakingAmount || '',
        staking_apr: trade.stakingApr || '',
        staking_returns: trade.stakingReturns || '',
        staking_returns_type: trade.stakingReturnsType || 'dollar',
      })
      .select()
      .single();
    if (data) {
      // Only add to local trades state if the trade belongs to the active account
      if (targetAccountId === activeAccountId) {
        setTrades((prev) => [mapTradeRow(data), ...prev]);
      }

      // Notify shared users about the new trade
      const accountName = accounts.find(a => a.id === targetAccountId)?.name || 'Account';
      const { data: shares } = await supabase
        .from("account_shares")
        .select("shared_with_user_id, owner_id")
        .eq("account_id", targetAccountId)
        .eq("status", "accepted");

      if (shares) {
        const { data: accData } = await supabase
          .from("trading_accounts")
          .select("user_id")
          .eq("id", targetAccountId)
          .single();

        const usersToNotify = new Set<string>();
        (shares as any[]).forEach(s => {
          if (s.shared_with_user_id && s.shared_with_user_id !== user.id) usersToNotify.add(s.shared_with_user_id);
          if (s.owner_id && s.owner_id !== user.id) usersToNotify.add(s.owner_id);
        });
        if (accData && (accData as any).user_id !== user.id) usersToNotify.add((accData as any).user_id);

        const pnlVal = parseFloat(trade.pnl?.replace('+', '') || '0');
        const tradeNotifTitle = `New trade on ${accountName}`;
        const tradeNotifMessage = `${user.email || 'A user'} logged ${trade.pair} ${trade.direction} (P&L: ${pnlVal >= 0 ? '+' : ''}$${pnlVal.toFixed(2)})`;

        for (const uid of usersToNotify) {
          await supabase.rpc('create_shared_account_notification', {
            p_user_id: uid,
            p_title: tradeNotifTitle,
            p_message: tradeNotifMessage,
            p_account_id: targetAccountId,
          });
        }
      }
    }
  }, [user, activeAccountId, accounts]);

  const updateTrade = useCallback(async (tradeId: number, updatedFields: Partial<Trade>) => {
    if (!user) return;
    const trade = trades.find((t) => t.id === tradeId);
    if (!trade?.dbId) return;

    const dbUpdate: Record<string, unknown> = {};
    if (updatedFields.pair !== undefined) dbUpdate.pair = updatedFields.pair;
    if (updatedFields.direction !== undefined) dbUpdate.direction = updatedFields.direction;
    if (updatedFields.entry !== undefined) dbUpdate.entry_price = updatedFields.entry;
    if (updatedFields.exit !== undefined) dbUpdate.exit_price = updatedFields.exit;
    if (updatedFields.pnl !== undefined) dbUpdate.pnl = updatedFields.pnl;
    if (updatedFields.notes !== undefined) dbUpdate.notes = updatedFields.notes;
    if (updatedFields.date !== undefined) dbUpdate.trade_date = updatedFields.date;
    if (updatedFields.time !== undefined) dbUpdate.trade_time = updatedFields.time;
    if (updatedFields.category !== undefined) dbUpdate.category = updatedFields.category;
    if (updatedFields.stopLoss !== undefined) dbUpdate.stop_loss = updatedFields.stopLoss;
    if (updatedFields.commission !== undefined) dbUpdate.commission = updatedFields.commission;
    if (updatedFields.commissionType !== undefined) dbUpdate.commission_type = updatedFields.commissionType;
    if (updatedFields.isOption !== undefined) dbUpdate.is_option = updatedFields.isOption;
    if (updatedFields.optionStrategy !== undefined) dbUpdate.option_strategy = updatedFields.optionStrategy;
    if (updatedFields.tradeType !== undefined) dbUpdate.trade_type = updatedFields.tradeType;
    if (updatedFields.callPut !== undefined) dbUpdate.call_put = updatedFields.callPut;
    if (updatedFields.expiryDate !== undefined) dbUpdate.expiry_date = updatedFields.expiryDate || null;
    if (updatedFields.strike1 !== undefined) dbUpdate.strike_1 = updatedFields.strike1;
    if (updatedFields.strike2 !== undefined) dbUpdate.strike_2 = updatedFields.strike2;
    if (updatedFields.maxProfit !== undefined) dbUpdate.max_profit = updatedFields.maxProfit;
    if (updatedFields.maxLoss !== undefined) dbUpdate.max_loss = updatedFields.maxLoss;
    if (updatedFields.tradeStatus !== undefined) dbUpdate.trade_status = updatedFields.tradeStatus;
    if (updatedFields.emotionalState !== undefined) dbUpdate.emotional_state = updatedFields.emotionalState;
    if (updatedFields.selfReflection !== undefined) dbUpdate.self_reflection = updatedFields.selfReflection;
    if (updatedFields.isStaking !== undefined) dbUpdate.is_staking = updatedFields.isStaking;
    if (updatedFields.stakingDate !== undefined) dbUpdate.staking_date = updatedFields.stakingDate || null;
    if (updatedFields.stakingType !== undefined) dbUpdate.staking_type = updatedFields.stakingType;
    if (updatedFields.stakingAmount !== undefined) dbUpdate.staking_amount = updatedFields.stakingAmount;
    if (updatedFields.stakingApr !== undefined) dbUpdate.staking_apr = updatedFields.stakingApr;
    if (updatedFields.stakingReturns !== undefined) dbUpdate.staking_returns = updatedFields.stakingReturns;
    if (updatedFields.stakingReturnsType !== undefined) dbUpdate.staking_returns_type = updatedFields.stakingReturnsType;

    await supabase.from("trades").update(dbUpdate).eq("id", trade.dbId);
    setTrades((prev) => prev.map((t) => t.id === tradeId ? { ...t, ...updatedFields } : t));
  }, [user, trades]);

  const deleteTrade = useCallback(async (tradeId: number) => {
    if (!user) return;
    const trade = trades.find((t) => t.id === tradeId);
    if (trade?.dbId) {
      await supabase.from("trades").delete().eq("id", trade.dbId);
    }
    setTrades((prev) => prev.filter((t) => t.id !== tradeId));
  }, [user, trades]);

  // Fetch all trades across all accounts for overview
  const fetchAllAccountsData = useCallback(async () => {
    if (!user) return [];
    const { data } = await supabase
      .from("trades")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (!data) return [];
    return data.map((t) => ({
      ...mapTradeRow(t),
      accountId: t.account_id,
    }));
  }, [user]);

  // Fetch all capital adjustments across all accounts
  const fetchAllAdjustments = useCallback(async () => {
    if (!user) return [];
    const { data } = await supabase
      .from("capital_adjustments")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });
    if (!data) return [];
    return data.map((a) => ({
      id: Date.parse(a.created_at),
      type: a.type as "deposit" | "withdrawal",
      amount: Number(a.amount),
      date: a.date,
      dbId: a.id,
      accountId: a.account_id,
    }));
  }, [user]);

  return {
    accounts,
    activeAccountId,
    activeAccount,
    setActiveAccountId,
    addAccount,
    renameAccount,
    deleteAccount,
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
    updateTrade,
    deleteTrade,
    setTrades,
    setCapitalAdjustments,
    fetchAllAccountsData,
    fetchAllAdjustments,
  };
}
