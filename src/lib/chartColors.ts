/**
 * Unified chart color palette for all budget/financial charts.
 * Colors are mapped by category NAME (not index) for consistency across sections.
 * Manual overrides are persisted in localStorage.
 */
export const BUDGET_CHART_COLORS = [
  'hsl(210, 100%, 50%)',   // Blue (primary)
  'hsl(0, 85%, 55%)',      // Red
  'hsl(145, 80%, 42%)',    // Green
  'hsl(45, 95%, 55%)',     // Gold
  'hsl(280, 67%, 55%)',    // Purple
  'hsl(195, 90%, 50%)',    // Cyan
  'hsl(30, 90%, 55%)',     // Orange
  'hsl(330, 80%, 55%)',    // Pink
  'hsl(170, 70%, 45%)',    // Teal
  'hsl(60, 80%, 48%)',     // Yellow-green
  'hsl(310, 75%, 55%)',    // Magenta
  'hsl(200, 80%, 50%)',    // Sky blue
  'hsl(15, 85%, 55%)',     // Vermillion
  'hsl(260, 65%, 60%)',    // Lavender
  'hsl(120, 55%, 45%)',    // Forest green
  'hsl(350, 75%, 50%)',    // Crimson
];

const STORAGE_KEY = 'budget-category-colors';

/** Load manual color overrides from localStorage */
function loadOverrides(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

/** Save a manual color override */
export function setCategoryColor(categoryName: string, color: string): void {
  const overrides = loadOverrides();
  overrides[categoryName] = color;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
}

/** Remove a manual color override (revert to auto) */
export function removeCategoryColor(categoryName: string): void {
  const overrides = loadOverrides();
  delete overrides[categoryName];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
}

/**
 * Deterministic hash for a category name → stable palette index.
 * Same name always gets the same color regardless of sort order.
 */
function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Get color for a category by name.
 * Priority: manual override > deterministic hash mapping.
 */
export function getCategoryColor(name: string): string {
  const overrides = loadOverrides();
  if (overrides[name]) return overrides[name];
  return BUDGET_CHART_COLORS[hashName(name) % BUDGET_CHART_COLORS.length];
}

/**
 * Build a color map for an array of data items.
 * Use this to ensure donuts + legends use the same colors.
 */
export function buildColorMap(items: { name: string }[]): Record<string, string> {
  const map: Record<string, string> = {};
  items.forEach(item => {
    map[item.name] = getCategoryColor(item.name);
  });
  return map;
}
