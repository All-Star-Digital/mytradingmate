import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const CURRENCIES = [
  { code: "USD", symbol: "$", flag: "🇺🇸" },
  { code: "AUD", symbol: "A$", flag: "🇦🇺" },
  { code: "EUR", symbol: "€", flag: "🇪🇺" },
  { code: "GBP", symbol: "£", flag: "🇬🇧" },
  { code: "JPY", symbol: "¥", flag: "🇯🇵" },
  { code: "CAD", symbol: "C$", flag: "🇨🇦" },
  { code: "CHF", symbol: "Fr", flag: "🇨🇭" },
  { code: "NZD", symbol: "NZ$", flag: "🇳🇿" },
  { code: "SGD", symbol: "S$", flag: "🇸🇬" },
  { code: "HKD", symbol: "HK$", flag: "🇭🇰" },
];

const DREAM_PROMPTS = [
  { emoji: "🏖️", label: "Dream Holiday", color: "from-cyan-500/20 to-blue-500/20 border-cyan-500/30", textColor: "text-cyan-400" },
  { emoji: "🏡", label: "Dream Home", color: "from-green-500/20 to-emerald-500/20 border-green-500/30", textColor: "text-green-400" },
  { emoji: "🚗", label: "Dream Car", color: "from-orange-500/20 to-amber-500/20 border-orange-500/30", textColor: "text-orange-400" },
  { emoji: "💼", label: "Quit My Job", color: "from-purple-500/20 to-violet-500/20 border-purple-500/30", textColor: "text-purple-400" },
  { emoji: "🧘", label: "No More Stress", color: "from-pink-500/20 to-rose-500/20 border-pink-500/30", textColor: "text-pink-400" },
  { emoji: "👨‍👩‍👧‍👦", label: "Family Security", color: "from-yellow-500/20 to-amber-500/20 border-yellow-500/30", textColor: "text-yellow-400" },
  { emoji: "🌍", label: "Travel The World", color: "from-teal-500/20 to-cyan-500/20 border-teal-500/30", textColor: "text-teal-400" },
  { emoji: "📚", label: "Financial Education", color: "from-indigo-500/20 to-blue-500/20 border-indigo-500/30", textColor: "text-indigo-400" },
  { emoji: "🎓", label: "Kids' Education", color: "from-sky-500/20 to-blue-500/20 border-sky-500/30", textColor: "text-sky-400" },
  { emoji: "🏄", label: "Live By The Beach", color: "from-blue-500/20 to-sky-500/20 border-blue-500/30", textColor: "text-blue-400" },
  { emoji: "🎸", label: "Follow My Passion", color: "from-red-500/20 to-rose-500/20 border-red-500/30", textColor: "text-red-400" },
  { emoji: "🤲", label: "Give Back / Charity", color: "from-lime-500/20 to-green-500/20 border-lime-500/30", textColor: "text-lime-400" },
];

const FREEDOM_PROMPTS = [
  { emoji: "☀️", label: "Wake up without an alarm" },
  { emoji: "🛫", label: "Book a flight on a whim" },
  { emoji: "🍽️", label: "Never check a menu price" },
  { emoji: "🎁", label: "Spoil the people I love" },
  { emoji: "🕐", label: "Own my time completely" },
  { emoji: "🏋️", label: "Focus on my health" },
  { emoji: "🌱", label: "Invest in my growth" },
  { emoji: "🐕", label: "Rescue animals" },
];

interface MyGoalsProps {
  defaultCurrency?: string;
}

const MyGoals = ({ defaultCurrency = "USD" }: MyGoalsProps) => {
  const [currency, setCurrency] = useState(defaultCurrency);
  const [goalAmount, setGoalAmount] = useState("");
  const [monthlyIncome, setMonthlyIncome] = useState("");
  const [meaning, setMeaning] = useState("");
  const [selectedDreams, setSelectedDreams] = useState<string[]>([]);
  const [selectedFreedoms, setSelectedFreedoms] = useState<string[]>([]);
  const [customDream, setCustomDream] = useState("");

  const currencySymbol = CURRENCIES.find(c => c.code === currency)?.symbol || "$";

  const toggleDream = (label: string) => {
    setSelectedDreams(prev =>
      prev.includes(label) ? prev.filter(d => d !== label) : [...prev, label]
    );
  };

  const toggleFreedom = (label: string) => {
    setSelectedFreedoms(prev =>
      prev.includes(label) ? prev.filter(f => f !== label) : [...prev, label]
    );
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Hero Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-foreground">
          🎯 My Trading Goals 🚀
        </h1>
        <p className="text-muted-foreground text-lg">
          Dream big, trade smart, live free ✨
        </p>
      </div>

      {/* Goal Amount Card */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            💰 What's Your Magic Number?
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            How much do you need to live off your trading income?
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3">
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger className="w-[140px] bg-muted border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map(c => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.flag} {c.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">
                {currencySymbol}
              </span>
              <Input
                type="number"
                placeholder="e.g. 100,000"
                value={goalAmount}
                onChange={e => setGoalAmount(e.target.value)}
                className="pl-8 bg-muted border-border text-lg font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-foreground mb-1.5 block">
              💵 Monthly income goal
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">
                {currencySymbol}
              </span>
              <Input
                type="number"
                placeholder="e.g. 5,000 per month"
                value={monthlyIncome}
                onChange={e => setMonthlyIncome(e.target.value)}
                className="pl-8 bg-muted border-border"
              />
            </div>
          </div>

          {goalAmount && monthlyIncome && (
            <div className="rounded-xl bg-primary/10 border border-primary/20 p-4 text-center space-y-1">
              <p className="text-sm text-muted-foreground">Months to reach your goal</p>
              <p className="text-3xl font-bold text-primary">
                {Math.ceil(parseFloat(goalAmount) / parseFloat(monthlyIncome))} months 📅
              </p>
              <p className="text-xs text-muted-foreground">
                ({(parseFloat(goalAmount) / parseFloat(monthlyIncome) / 12).toFixed(1)} years)
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* What Does It Mean Card */}
      <Card className="border-purple-500/20 bg-gradient-to-br from-purple-500/5 to-violet-500/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            💭 What Would It Mean To You?
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Close your eyes... imagine you've hit your goal. What does life look like? 🌅
          </p>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Write freely... e.g. I'd finally quit my 9-5, spend mornings with my kids, travel whenever I want, never worry about bills again... 🌟"
            value={meaning}
            onChange={e => setMeaning(e.target.value)}
            className="bg-muted border-border min-h-[120px] text-sm"
          />
        </CardContent>
      </Card>

      {/* Dream Bubbles */}
      <Card className="border-cyan-500/20 bg-gradient-to-br from-cyan-500/5 to-teal-500/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            ✨ What Are You Dreaming Of?
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Tap the dreams that fire you up! Select as many as you want 🔥
          </p>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {DREAM_PROMPTS.map(dream => {
              const isSelected = selectedDreams.includes(dream.label);
              return (
                <button
                  key={dream.label}
                  onClick={() => toggleDream(dream.label)}
                  className={`px-4 py-2.5 rounded-2xl text-sm font-medium border transition-all duration-200 ${
                    isSelected
                      ? `bg-gradient-to-r ${dream.color} ${dream.textColor} border-current scale-105 shadow-lg`
                      : "bg-muted/50 border-border text-muted-foreground hover:text-foreground hover:border-muted-foreground/50 hover:scale-102"
                  }`}
                >
                  <span className="text-lg mr-1.5">{dream.emoji}</span>
                  {dream.label}
                </button>
              );
            })}
          </div>
          <div className="mt-4">
            <Input
              placeholder="✍️ Add your own dream..."
              value={customDream}
              onChange={e => setCustomDream(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && customDream.trim()) {
                  setSelectedDreams(prev => [...prev, customDream.trim()]);
                  setCustomDream("");
                }
              }}
              className="bg-muted border-border"
            />
            {customDream && (
              <p className="text-xs text-muted-foreground mt-1">Press Enter to add</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Financial Freedom Prompts */}
      <Card className="border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-yellow-500/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            🦋 What Does Financial Freedom Look Like?
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Pick the ones that make your heart sing 💛
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FREEDOM_PROMPTS.map(item => {
              const isSelected = selectedFreedoms.includes(item.label);
              return (
                <button
                  key={item.label}
                  onClick={() => toggleFreedom(item.label)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-left text-sm font-medium transition-all duration-200 ${
                    isSelected
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-400 shadow-md"
                      : "bg-muted/50 border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  <span className="text-2xl">{item.emoji}</span>
                  <span>{item.label}</span>
                  {isSelected && <span className="ml-auto text-lg">✅</span>}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Motivational Footer */}
      <div className="text-center py-6 space-y-2">
        <p className="text-2xl">🌟 Keep your eyes on the prize 🌟</p>
        <p className="text-sm text-muted-foreground">
          Every trade brings you one step closer to your dreams
        </p>
        <div className="flex justify-center gap-2 text-2xl pt-2">
          🎯 📈 💪 🔥 🚀
        </div>
      </div>
    </div>
  );
};

export default MyGoals;
