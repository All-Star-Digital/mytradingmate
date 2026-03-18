export type SubscriptionTier = 'free' | 'bronze' | 'silver' | 'gold' | 'platinum' | 'no_charge';

export const TIER_ORDER: SubscriptionTier[] = ['free', 'bronze', 'silver', 'gold', 'platinum', 'no_charge'];

export const TIER_LABELS: Record<SubscriptionTier, string> = {
  free: 'Free',
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  no_charge: 'No Charge',
};

export const TIER_COLORS: Record<SubscriptionTier, string> = {
  free: 'text-muted-foreground',
  bronze: 'text-amber-700',
  silver: 'text-slate-400',
  gold: 'text-yellow-500',
  platinum: 'text-violet-400',
  no_charge: 'text-emerald-500',
};

export const TIER_BG_COLORS: Record<SubscriptionTier, string> = {
  free: 'from-muted to-muted/50',
  bronze: 'from-amber-700 to-amber-900',
  silver: 'from-slate-400 to-slate-600',
  gold: 'from-yellow-400 to-amber-600',
  platinum: 'from-violet-500 to-purple-700',
  no_charge: 'from-emerald-500 to-emerald-700',
};

export type PaidTier = 'bronze' | 'silver' | 'gold' | 'platinum';
export const TIER_PRICING: Record<PaidTier, { monthly: number; quarterly: number; yearly: number }> = {
  bronze: { monthly: 4.99, quarterly: 14.97, yearly: 59.88 },
  silver: { monthly: 9.99, quarterly: 29.97, yearly: 119.88 },
  gold: { monthly: 14.99, quarterly: 44.97, yearly: 179.88 },
  platinum: { monthly: 24.99, quarterly: 74.97, yearly: 299.88 },
};

// Map section keys to the minimum tier required
export const FEATURE_TIERS: Record<string, SubscriptionTier> = {
  // Always available
  settings: 'free',

  // Bronze tier
  riskreward: 'bronze',
  journal: 'bronze',
  position: 'bronze',

  // Silver tier
  dashboard: 'silver',
  'token-purchase': 'silver',
  'budget-setup': 'silver',
  'budget-budget': 'silver',
  'budget-myaccounts': 'silver',

  // Gold tier
  dca: 'gold',
  myaccounts: 'gold',
  capital: 'gold',
  currency: 'gold',
  'journal-tp': 'gold',
  'account-sharing': 'gold',
  'budget-dashboard': 'gold',
  'budget-subscriptions': 'gold',
  'budget-calendar': 'gold',

  // Platinum tier
  'journal-options': 'platinum',
  strategies: 'platinum',
  staking: 'platinum',
  'asset-value': 'platinum',
  goals: 'platinum',
  firemeup: 'platinum',
  healthgoals: 'platinum',
  'budget-goals': 'platinum',
  'budget-debt': 'platinum',
  'budget-addtx': 'platinum',

  // Contact Admin tiers
  'contact-bug': 'free',
  'contact-suggestions': 'gold',
  'contact-referrer': 'platinum',
  'contact-other': 'gold',
};

// Account limits per tier
export const ACCOUNT_LIMITS: Record<SubscriptionTier, number> = {
  free: 1,
  bronze: 2,
  silver: 5,
  gold: Infinity,
  platinum: Infinity,
  no_charge: Infinity,
};

/** tierLevel: no_charge treated as platinum-level access */
export const tierLevel = (tier: SubscriptionTier): number => {
  if (tier === 'no_charge') return TIER_ORDER.indexOf('platinum');
  return TIER_ORDER.indexOf(tier);
};

/** Check if user's tier meets the minimum required tier */
export const meetsMinimumTier = (userTier: SubscriptionTier, requiredTier: SubscriptionTier): boolean => {
  return tierLevel(userTier) >= tierLevel(requiredTier);
};

/** Get the minimum tier required for a feature */
export const getFeatureTier = (featureKey: string): SubscriptionTier => {
  return FEATURE_TIERS[featureKey] ?? 'free';
};

/** Check if a user can access a specific feature */
export const canAccessFeature = (userTier: SubscriptionTier, featureKey: string): boolean => {
  return meetsMinimumTier(userTier, getFeatureTier(featureKey));
};

/** Get the account limit for a tier */
export const getAccountLimit = (tier: SubscriptionTier): number => {
  return ACCOUNT_LIMITS[tier];
};

/** Tier feature descriptions for upgrade dialog */
export const TIER_FEATURES: Record<PaidTier, string[]> = {
  bronze: [
    'Customise Profile',
    'Up to 2 Trading Accounts',
    'Profit & Risk Calculator',
    'Trade Journal (basic)',
    'Position Calculator',
  ],
  silver: [
    'Everything in Bronze',
    'Trading Dashboard',
    'Up to 5 Trading Accounts',
    'Crypto / Share Purchase Calc',
    'Budget Setup & Budget Tab',
  ],
  gold: [
    'Everything in Silver',
    'Unlimited Trading Accounts',
    'DCA Calculator',
    'My Accounts & Capital Management',
    'Account Sharing (View & Edit)',
    'Currency Converter',
    'Take Profit in Journal',
    'Budget Dashboard & Recurring Payments',
  ],
  platinum: [
    'Everything in Gold',
    'Unlimited Trading Accounts',
    'All Calculators (Staking, Asset Value)',
    'Options Trading in Journal',
    'Create Strategies',
    'My Goals',
    'Full Budget (Goals, Debt Snowball)',
    'Priority Support & All Future Features',
  ],
};
