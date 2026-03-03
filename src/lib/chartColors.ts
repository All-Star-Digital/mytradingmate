/**
 * Unified chart color palette for all budget/financial charts.
 * Each index maps to a distinct, high-contrast color.
 * Used by: SpendingBreakdownChart, DashboardTab, AdminBudgetSection, etc.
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

/**
 * Get a color for a category index, cycling through the palette.
 */
export function getCategoryColor(index: number): string {
  return BUDGET_CHART_COLORS[index % BUDGET_CHART_COLORS.length];
}
