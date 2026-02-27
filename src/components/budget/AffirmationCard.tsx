import { useState, useEffect } from 'react';
import { getDailyAffirmation, getRandomAffirmation } from '@/data/affirmations';
import { Card, CardContent } from '@/components/ui/card';
import { Sparkles, RefreshCw, Pencil, Check, X, Library, Lock, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';

const QUOTE_COLORS = [
  { value: 'primary', label: 'Default Blue', from: 'hsl(217, 91%, 60%)', to: 'hsl(217, 91%, 50%)' },
  { value: 'red', label: 'Bright Red', from: 'hsl(0, 85%, 55%)', to: 'hsl(0, 85%, 45%)' },
  { value: 'green', label: 'Emerald', from: 'hsl(152, 70%, 45%)', to: 'hsl(152, 70%, 35%)' },
  { value: 'purple', label: 'Purple', from: 'hsl(270, 70%, 55%)', to: 'hsl(270, 70%, 45%)' },
  { value: 'orange', label: 'Sunset Orange', from: 'hsl(25, 90%, 55%)', to: 'hsl(25, 90%, 45%)' },
  { value: 'pink', label: 'Hot Pink', from: 'hsl(330, 80%, 55%)', to: 'hsl(330, 80%, 45%)' },
  { value: 'teal', label: 'Teal', from: 'hsl(180, 70%, 40%)', to: 'hsl(180, 70%, 30%)' },
  { value: 'gold', label: 'Gold', from: 'hsl(45, 90%, 50%)', to: 'hsl(45, 90%, 40%)' },
];

function getGradient(colorValue: string) {
  const c = QUOTE_COLORS.find(x => x.value === colorValue) || QUOTE_COLORS[0];
  return `linear-gradient(135deg, ${c.from}, ${c.to})`;
}

interface CatalogueQuote {
  id: string;
  quote: string;
  color: string;
  locked: boolean;
  created_at: string;
  is_active: boolean;
}

interface AffirmationCardProps {
  page?: string;
}

export default function AffirmationCard({ page }: AffirmationCardProps = {}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [affirmation, setAffirmation] = useState(getDailyAffirmation);
  const [useCustom, setUseCustom] = useState(false);
  const [customQuote, setCustomQuote] = useState('');
  const [selectedColor, setSelectedColor] = useState('primary');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftColor, setDraftColor] = useState('primary');
  const [loading, setLoading] = useState(true);
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [catalogue, setCatalogue] = useState<CatalogueQuote[]>([]);
  const [displayMode, setDisplayMode] = useState<'daily' | 'manual'>('manual');

  const [displayPages, setDisplayPages] = useState<string[]>(['budget-dashboard']);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      supabase.from('user_quotes').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('quote_catalogue' as any).select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    ]).then(([quoteRes, catRes]) => {
      const catData = ((catRes.data || []) as any) as CatalogueQuote[];
      setCatalogue(catData);
      
      if (quoteRes.data) {
        const mode = (quoteRes.data as any).display_mode || 'manual';
        setDisplayMode(mode);
        setUseCustom(quoteRes.data.use_custom_quote);
        setSelectedColor((quoteRes.data as any).color || 'primary');
        setDisplayPages((quoteRes.data as any).display_pages || ['budget-dashboard']);

        if (mode === 'daily' && catData.length > 0) {
          const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
          const dailyQuote = catData[dayOfYear % catData.length];
          setCustomQuote(dailyQuote.quote);
          setSelectedColor(dailyQuote.color);
          setUseCustom(true);
        } else {
          setCustomQuote(quoteRes.data.quote);
        }
      }
      setLoading(false);
    });
  }, [user]);

  const shuffle = () => setAffirmation(prev => getRandomAffirmation(prev));

  const saveSettings = async (custom: boolean, quote: string, color: string) => {
    if (!user) return;
    const { error } = await supabase
      .from('user_quotes')
      .upsert({
        user_id: user.id,
        use_custom_quote: custom,
        quote,
        color,
        updated_at: new Date().toISOString(),
      } as any, { onConflict: 'user_id' });
    if (error) toast({ title: 'Error saving', description: error.message, variant: 'destructive' });
  };

  const handleToggle = async (checked: boolean) => {
    setUseCustom(checked);
    if (checked && !customQuote) {
      setEditing(true);
      setDraft('');
      setDraftColor(selectedColor);
    }
    await saveSettings(checked, customQuote, selectedColor);
  };

  const handleSaveQuote = async () => {
    if (!draft.trim() || !user) return;
    const quoteText = draft.trim();
    setCustomQuote(quoteText);
    setSelectedColor(draftColor);
    setEditing(false);

    // Save to catalogue (locked + datestamped automatically)
    const { data: newEntry } = await (supabase.from('quote_catalogue' as any) as any)
      .insert({ user_id: user.id, quote: quoteText, color: draftColor, locked: true, is_active: true })
      .select().single();

    // Deactivate other quotes
    if (newEntry) {
      await (supabase.from('quote_catalogue' as any) as any)
        .update({ is_active: false })
        .eq('user_id', user.id)
        .neq('id', newEntry.id);
      setCatalogue(prev => [{ ...newEntry, is_active: true }, ...prev.map(q => ({ ...q, is_active: false }))]);
    }

    await saveSettings(true, quoteText, draftColor);
    toast({ title: 'Quote saved to catalogue! 📚' });
  };

  const activateCatalogueQuote = async (q: CatalogueQuote) => {
    if (!user) return;
    setCustomQuote(q.quote);
    setSelectedColor(q.color);
    setUseCustom(true);

    // Set active
    await (supabase.from('quote_catalogue' as any) as any).update({ is_active: false }).eq('user_id', user.id);
    await (supabase.from('quote_catalogue' as any) as any).update({ is_active: true }).eq('id', q.id);
    setCatalogue(prev => prev.map(x => ({ ...x, is_active: x.id === q.id })));
    await saveSettings(true, q.quote, q.color);
    setCatalogueOpen(false);
    toast({ title: 'Quote activated!' });
  };

  const changeColor = async (color: string) => {
    setSelectedColor(color);
    setColorPickerOpen(false);
    await saveSettings(useCustom, customQuote, color);
    // Update active catalogue entry color too
    const active = catalogue.find(q => q.is_active);
    if (active) {
      await (supabase.from('quote_catalogue' as any) as any).update({ color }).eq('id', active.id);
      setCatalogue(prev => prev.map(q => q.id === active.id ? { ...q, color } : q));
    }
  };

  const displayText = useCustom && customQuote ? customQuote : affirmation;
  const activeColor = useCustom ? selectedColor : 'primary';

  if (loading) return null;
  
  // If a page filter is provided, only render if this page is in the display_pages list
  if (page && !displayPages.includes(page)) return null;

  return (
    <>
      <Card className="relative overflow-hidden border-0 text-white" style={{ background: getGradient(activeColor) }}>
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
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-white/70 hover:text-white hover:bg-white/10" onClick={() => setColorPickerOpen(true)}>
                <Palette className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-white/70 hover:text-white hover:bg-white/10" onClick={() => setCatalogueOpen(true)}>
                <Library className="h-4 w-4" />
              </Button>
              {useCustom && customQuote && !editing && (
                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-white/70 hover:text-white hover:bg-white/10" onClick={() => { setDraft(customQuote); setDraftColor(selectedColor); setEditing(true); }}>
                  <Pencil className="h-4 w-4" />
                </Button>
              )}
              {!useCustom && (
                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-white/70 hover:text-white hover:bg-white/10" onClick={shuffle}>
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
                className="bg-white/15 border-white/20 text-white placeholder:text-white/50 resize-none"
                rows={3}
                autoFocus
              />
              <div className="flex flex-wrap gap-1.5">
                {QUOTE_COLORS.map(c => (
                  <button
                    key={c.value}
                    className={`h-6 w-6 rounded-full border-2 transition-transform ${draftColor === c.value ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ background: c.from }}
                    onClick={() => setDraftColor(c.value)}
                    title={c.label}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" className="bg-white/20 hover:bg-white/30 text-white border-0" onClick={handleSaveQuote} disabled={!draft.trim()}>
                  <Check className="h-3.5 w-3.5 mr-1" /> Save to Catalogue
                </Button>
                <Button size="sm" variant="ghost" className="text-white/70 hover:text-white hover:bg-white/10" onClick={() => { setEditing(false); if (!customQuote) setUseCustom(false); }}>
                  <X className="h-3.5 w-3.5 mr-1" /> Cancel
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-lg font-medium leading-relaxed italic">"{displayText}"</p>
          )}

          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/15">
            <Switch id="quote-mode" checked={useCustom} onCheckedChange={handleToggle} className="data-[state=checked]:bg-white/30 data-[state=unchecked]:bg-white/15" />
            <Label htmlFor="quote-mode" className="text-xs cursor-pointer opacity-80">Use my own quote</Label>
          </div>
        </CardContent>
      </Card>

      {/* Color Picker Dialog */}
      <Dialog open={colorPickerOpen} onOpenChange={setColorPickerOpen}>
        <DialogContent className="max-w-xs">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Palette className="h-5 w-5" /> Quote Color</DialogTitle></DialogHeader>
          <div className="grid grid-cols-4 gap-3 pt-2">
            {QUOTE_COLORS.map(c => (
              <button key={c.value} className={`flex flex-col items-center gap-1.5 p-2 rounded-lg transition-all ${activeColor === c.value ? 'ring-2 ring-primary bg-muted' : 'hover:bg-muted/50'}`} onClick={() => changeColor(c.value)}>
                <div className="h-10 w-10 rounded-full shadow-md" style={{ background: `linear-gradient(135deg, ${c.from}, ${c.to})` }} />
                <span className="text-[10px] font-medium text-muted-foreground">{c.label}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Quote Catalogue Dialog */}
      <Dialog open={catalogueOpen} onOpenChange={setCatalogueOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Library className="h-5 w-5" /> My Quote Catalogue</DialogTitle></DialogHeader>
          {catalogue.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No quotes saved yet. Toggle "Use my own quote" and save one!</p>
          ) : (
            <ScrollArea className="max-h-80">
              <div className="space-y-2 pr-3">
                {catalogue.map(q => (
                  <div key={q.id} className={`p-3 rounded-lg border transition-all cursor-pointer hover:shadow-md ${q.is_active ? 'ring-2 ring-primary border-primary/30' : 'border-border'}`} onClick={() => activateCatalogueQuote(q)}>
                    <div className="flex items-start gap-2">
                      <div className="h-4 w-4 rounded-full shrink-0 mt-0.5" style={{ background: (QUOTE_COLORS.find(c => c.value === q.color) || QUOTE_COLORS[0]).from }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium italic leading-snug">"{q.quote}"</p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <Lock className="h-3 w-3 text-muted-foreground" />
                          <span className="text-[10px] text-muted-foreground">{format(new Date(q.created_at), 'MMM d, yyyy • h:mm a')}</span>
                          {q.is_active && <Badge variant="secondary" className="text-[9px] h-4 px-1.5">Active</Badge>}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
          <Button className="w-full mt-2" onClick={() => { setCatalogueOpen(false); setUseCustom(true); setEditing(true); setDraft(''); setDraftColor(selectedColor); }}>
            <Pencil className="h-3.5 w-3.5 mr-1.5" /> Add New Quote
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
