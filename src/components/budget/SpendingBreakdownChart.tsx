import { useMemo, useState } from 'react';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { CalendarIcon } from 'lucide-react';
import { BUDGET_CHART_COLORS, getCategoryColor, buildColorMap } from '@/lib/chartColors';
import CategoryColorPicker from '@/components/budget/CategoryColorPicker';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface SpendingBreakdownChartProps {
  expenses: { category: string; amount: number; currency?: string; date: string }[];
}

export default function SpendingBreakdownChart({ expenses }: SpendingBreakdownChartProps) {
  const [expanded, setExpanded] = useState(false);
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [colorKey, setColorKey] = useState(0);

  // Build available months from data
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    expenses.forEach(t => {
      const d = new Date(t.date + 'T00:00:00');
      set.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    });
    return [...set].sort().reverse();
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    if (monthFilter === 'all') return expenses;
    return expenses.filter(t => {
      const d = new Date(t.date + 'T00:00:00');
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return key === monthFilter;
    });
  }, [expenses, monthFilter]);

  const data = useMemo(() => {
    const map: Record<string, number> = {};
    filteredExpenses.forEach(t => { map[t.category] = (map[t.category] || 0) + t.amount; });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value);
  }, [filteredExpenses]);

  const total = data.reduce((s, d) => s + d.value, 0);

  if (expenses.length === 0) return null;

  const formatMonthLabel = (key: string) => {
    if (key === 'all') return 'All Time';
    const [y, m] = key.split('-');
    return `${MONTH_NAMES[parseInt(m) - 1]} ${y}`;
  };

  return (
    <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
      <CardContent className="pt-5 pb-4">
        <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between">
          <CardTitle className="text-base">Spending Breakdown</CardTitle>
          <div className="flex items-center gap-2">
            <span className="text-sm font-mono text-muted-foreground">${total.toFixed(2)}</span>
            <span className="text-xs text-muted-foreground">{expanded ? 'Hide' : 'Show'}</span>
          </div>
        </button>

        {expanded && (
          <div className="mt-4 space-y-4">
            {/* Month filter */}
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground" />
              <Select value={monthFilter} onValueChange={setMonthFilter}>
                <SelectTrigger className="h-8 w-[150px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  {availableMonths.map(m => (
                    <SelectItem key={m} value={m}>{formatMonthLabel(m)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {data.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No expenses for this period</p>
            ) : (
              <>
                {/* Chart */}
                <div className="flex items-center justify-center">
                  <div className="w-[200px] h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data}
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={80}
                          paddingAngle={2}
                          dataKey="value"
                        >
                          {data.map((d) => (
                            <Cell key={d.name} fill={getCategoryColor(d.name)} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: number) => [`$${value.toFixed(2)}`, '']}
                          contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Category list */}
                <div className="space-y-1.5">
                  {data.map((item) => {
                    const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0';
                    return (
                      <div key={item.name} className="flex items-center gap-2 text-sm">
                        <CategoryColorPicker
                          categoryName={item.name}
                          currentColor={getCategoryColor(item.name)}
                          onColorChange={() => setColorKey(k => k + 1)}
                        />
                        <span className="flex-1 truncate text-muted-foreground">{item.name}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">{pct}%</span>
                        <span className="font-mono text-xs font-semibold tabular-nums w-20 text-right">${item.value.toFixed(2)}</span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
