import { useState, useMemo } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Search } from 'lucide-react';

const EMOJI_MAP: Record<string, string[]> = {
  '🏦': ['bank', 'finance'], '💰': ['money', 'bag', 'rich'], '💵': ['dollar', 'cash', 'money'],
  '💳': ['card', 'credit', 'debit'], '💲': ['dollar', 'money'], '🪙': ['coin', 'money', 'gold'],
  '📄': ['document', 'paper'], '🏧': ['atm', 'bank'], '💎': ['gem', 'diamond', 'luxury'],
  '📊': ['chart', 'graph', 'stats'], '📈': ['chart', 'up', 'growth'], '📉': ['chart', 'down', 'loss'],
  '🧾': ['receipt', 'bill'], '💸': ['money', 'fly', 'spending'], '🤑': ['money', 'face', 'rich'],
  '💱': ['exchange', 'currency'], '🏛️': ['institution', 'bank'], '💹': ['stock', 'market'],
  '🧮': ['abacus', 'calculate'], '💡': ['idea', 'light'], '🛒': ['cart', 'shopping', 'grocery'],
  '🍔': ['burger', 'food'], '🛍️': ['shopping', 'bags'], '🍕': ['pizza', 'food'],
  '☕': ['coffee', 'cafe'], '🍺': ['beer', 'drink'], '🥗': ['salad', 'food', 'healthy'],
  '🚗': ['car', 'auto', 'vehicle'], '✈️': ['plane', 'travel'], '🚌': ['bus', 'transit'],
  '⛽': ['gas', 'fuel'], '🏠': ['house', 'home', 'rent'], '⚡': ['electric', 'power', 'energy'],
  '💧': ['water', 'utility'], '🔥': ['fire', 'gas', 'heating'], '📶': ['wifi', 'internet'],
  '🛠️': ['tools', 'repair'], '💻': ['laptop', 'computer', 'tech'], '📱': ['phone', 'mobile'],
  '🏥': ['hospital', 'health'], '💊': ['pill', 'medicine'], '🩺': ['doctor', 'medical'],
  '🧘': ['yoga', 'meditation'], '🏋️': ['gym', 'fitness'], '🏃': ['running', 'exercise'],
  '🎬': ['movie', 'film', 'cinema'], '🎵': ['music', 'note'], '🎮': ['game', 'gaming'],
  '📺': ['tv', 'streaming'], '🎧': ['headphones', 'music'], '🎤': ['microphone', 'podcast'],
  '🎓': ['graduation', 'education'], '📝': ['note', 'write'], '💼': ['briefcase', 'work'],
  '⭐': ['star', 'favorite'], '❤️': ['heart', 'love'], '🚀': ['rocket', 'startup'],
  '🎁': ['gift', 'present'], '🛡️': ['shield', 'protect'], '🔑': ['key', 'access'],
  '⚙️': ['gear', 'settings'], '🏆': ['trophy', 'winner'], '🎯': ['target', 'goal'],
  '👕': ['shirt', 'clothing'], '👟': ['shoe', 'sneaker'], '💄': ['lipstick', 'makeup'],
  '🧹': ['broom', 'cleaning'], '🛋️': ['couch', 'furniture'], '🍷': ['wine', 'drink'],
  '🍩': ['donut', 'snack'], '🥤': ['drink', 'soda'], '🏖️': ['beach', 'vacation'],
  '🧳': ['luggage', 'travel'], '🪴': ['plant', 'garden'], '🛏️': ['bed', 'bedroom'],
  '🚿': ['shower', 'bathroom'], '🦷': ['tooth', 'dental'], '👓': ['glasses', 'vision'],
  '📚': ['books', 'reading'], '🎟️': ['ticket', 'event'], '🎸': ['guitar', 'music'],
  '🌈': ['rainbow', 'color'], '☀️': ['sun', 'weather'], '🌙': ['moon', 'night'],
  '🐾': ['paw', 'pet'], '👑': ['crown', 'royal'], '✨': ['sparkle', 'magic'],
  '🔔': ['bell', 'notification'], '🏊': ['swimming', 'pool'], '🤿': ['diving', 'underwater'],
};

const EMOJI_GROUPS: { label: string; emojis: string[] }[] = [
  { label: 'Finance', emojis: ['🏦', '💰', '💵', '💳', '💲', '🪙', '📄', '🏧', '💎', '📊', '📈', '📉', '🧾', '💸', '🤑', '🏠', '💱', '🏛️', '💹', '🧮', '💡'] },
  { label: 'Shopping & Food', emojis: ['🛒', '🍔', '🛍️', '🍕', '☕', '🍺', '🥗', '👕', '👟', '💄', '🧹', '🛋️', '🍷', '🍩', '🥤'] },
  { label: 'Transport & Travel', emojis: ['🚗', '✈️', '🚌', '⛽', '🧳', '🏖️'] },
  { label: 'Home & Utilities', emojis: ['🏠', '⚡', '💧', '🔥', '📶', '🛠️', '🪴', '🛏️', '🚿', '💻', '📱'] },
  { label: 'Health & Wellness', emojis: ['🏥', '💊', '🩺', '🧘', '🏋️', '🏃', '🦷', '👓', '🏊', '🤿'] },
  { label: 'Entertainment', emojis: ['🎬', '🎵', '🎮', '📺', '🎧', '🎤', '📚', '🎟️', '🎸', '🎯'] },
  { label: 'Education & Work', emojis: ['🎓', '📝', '💼', '⚙️'] },
  { label: 'Symbols & Fun', emojis: ['⭐', '❤️', '🚀', '🎁', '🛡️', '🔑', '🏆', '🌈', '☀️', '🌙', '🐾', '👑', '✨', '🔔'] },
];

interface BudgetEmojiPickerProps {
  value: string;
  onChange: (emoji: string) => void;
  className?: string;
}

export default function BudgetEmojiPicker({ value, onChange, className }: BudgetEmojiPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filteredGroups = useMemo(() => {
    if (!search.trim()) return EMOJI_GROUPS;
    const q = search.toLowerCase().trim();
    return EMOJI_GROUPS.map(group => ({
      ...group,
      emojis: group.emojis.filter(emoji => {
        const keywords = EMOJI_MAP[emoji];
        if (!keywords) return false;
        return keywords.some(k => k.includes(q)) || group.label.toLowerCase().includes(q);
      }),
    })).filter(group => group.emojis.length > 0);
  }, [search]);

  const handleSelect = (emoji: string) => {
    onChange(emoji);
    setSearch('');
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) setSearch(''); }}>
      <PopoverTrigger asChild>
        <Button variant="outline" type="button" className={cn('text-xl h-10 w-14 p-0 flex items-center justify-center', className)}>
          {value || '📦'}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="start">
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input placeholder="Search icons..." value={search} onChange={e => {
              const val = e.target.value;
              setSearch(val);
              if (val && /\p{Emoji_Presentation}/u.test(val)) {
                const match = val.match(/\p{Emoji_Presentation}/u);
                if (match) { onChange(match[0]); setSearch(''); setOpen(false); }
              }
            }} className="h-8 text-sm pl-7" />
          </div>
          <div className="max-h-56 overflow-y-auto space-y-3">
            {filteredGroups.length === 0 && <p className="text-xs text-muted-foreground text-center py-4">No icons found</p>}
            {filteredGroups.map(group => (
              <div key={group.label}>
                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">{group.label}</p>
                <div className="grid grid-cols-8 gap-0.5">
                  {group.emojis.map(emoji => (
                    <button key={emoji} type="button" onClick={() => handleSelect(emoji)}
                      className={cn('h-8 w-8 flex items-center justify-center rounded-md text-lg hover:bg-muted transition-colors', value === emoji && 'bg-primary/10 ring-1 ring-primary')}>
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
