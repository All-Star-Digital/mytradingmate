import { useState } from 'react';
import { getDailyAffirmation, getRandomAffirmation } from '@/data/affirmations';
import { Card, CardContent } from '@/components/ui/card';
import { Sparkles, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AffirmationCard() {
  const [affirmation, setAffirmation] = useState(getDailyAffirmation);

  const shuffle = () => setAffirmation(prev => getRandomAffirmation(prev));

  return (
    <Card className="relative overflow-hidden border-0 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground">
      <div className="absolute inset-0 opacity-10">
        <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-white/20 blur-2xl" />
        <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-white/15 blur-2xl" />
      </div>
      <CardContent className="relative pt-5 pb-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-widest opacity-80">Daily Affirmation</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-primary-foreground/70 hover:text-primary-foreground hover:bg-white/10"
            onClick={shuffle}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-lg font-medium leading-relaxed italic">"{affirmation}"</p>
      </CardContent>
    </Card>
  );
}
