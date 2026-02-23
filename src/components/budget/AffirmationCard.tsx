import { useState, useEffect } from 'react';
import { getDailyAffirmation, getRandomAffirmation } from '@/data/affirmations';
import { Card, CardContent } from '@/components/ui/card';
import { Sparkles, RefreshCw, Pencil, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';

export default function AffirmationCard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [affirmation, setAffirmation] = useState(getDailyAffirmation);
  const [useCustom, setUseCustom] = useState(false);
  const [customQuote, setCustomQuote] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('user_quotes')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setUseCustom(data.use_custom_quote);
          setCustomQuote(data.quote);
        }
        setLoading(false);
      });
  }, [user]);

  const shuffle = () => setAffirmation(prev => getRandomAffirmation(prev));

  const saveSettings = async (custom: boolean, quote: string) => {
    if (!user) return;
    const { error } = await supabase
      .from('user_quotes')
      .upsert({
        user_id: user.id,
        use_custom_quote: custom,
        quote,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });
    if (error) {
      toast({ title: 'Error saving', description: error.message, variant: 'destructive' });
    }
  };

  const handleToggle = async (checked: boolean) => {
    setUseCustom(checked);
    if (checked && !customQuote) {
      setEditing(true);
      setDraft('');
    }
    await saveSettings(checked, customQuote);
  };

  const handleSaveQuote = async () => {
    if (!draft.trim()) return;
    setCustomQuote(draft.trim());
    setEditing(false);
    await saveSettings(true, draft.trim());
    toast({ title: 'Quote saved!' });
  };

  const displayText = useCustom && customQuote ? customQuote : affirmation;

  if (loading) return null;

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
            <span className="text-xs font-semibold uppercase tracking-widest opacity-80">
              {useCustom ? 'My Quote' : 'Daily Affirmation'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {useCustom && customQuote && !editing && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-primary-foreground/70 hover:text-primary-foreground hover:bg-white/10"
                onClick={() => { setDraft(customQuote); setEditing(true); }}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            {!useCustom && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-primary-foreground/70 hover:text-primary-foreground hover:bg-white/10"
                onClick={shuffle}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {editing ? (
          <div className="space-y-3">
            <Textarea
              value={draft}
              onChange={e => setDraft(e.target.value)}
              placeholder="Enter your personal quote or mantra..."
              className="bg-white/15 border-white/20 text-primary-foreground placeholder:text-primary-foreground/50 resize-none"
              rows={3}
              autoFocus
            />
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                className="bg-white/20 hover:bg-white/30 text-primary-foreground border-0"
                onClick={handleSaveQuote}
                disabled={!draft.trim()}
              >
                <Check className="h-3.5 w-3.5 mr-1" /> Save
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-primary-foreground/70 hover:text-primary-foreground hover:bg-white/10"
                onClick={() => { setEditing(false); if (!customQuote) setUseCustom(false); }}
              >
                <X className="h-3.5 w-3.5 mr-1" /> Cancel
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-lg font-medium leading-relaxed italic">"{displayText}"</p>
        )}

        <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/15">
          <Switch
            id="quote-mode"
            checked={useCustom}
            onCheckedChange={handleToggle}
            className="data-[state=checked]:bg-white/30 data-[state=unchecked]:bg-white/15"
          />
          <Label htmlFor="quote-mode" className="text-xs cursor-pointer opacity-80">
            Use my own quote
          </Label>
        </div>
      </CardContent>
    </Card>
  );
}
