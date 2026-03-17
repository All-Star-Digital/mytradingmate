import { useState, useRef } from "react";
import { Smile } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const EMOJI_GROUPS: Record<string, string[]> = {
  "😀 Faces": ["😀", "😎", "🤩", "😏", "🧐", "🤓", "😤", "🥶", "🔥", "💀", "👻", "🤖", "👽", "🎭"],
  "💰 Finance": ["💰", "💵", "💸", "📈", "📉", "💹", "🏦", "💳", "🪙", "💎", "🤑", "📊", "🧾", "💲"],
  "🎯 Trading": ["🎯", "🏆", "🥇", "⚡", "🚀", "📌", "🔔", "⏰", "🛡️", "⚖️", "🧲", "🎰", "🎲", "🃏"],
  "🌍 World": ["🌍", "🌎", "🌏", "🗺️", "🏔️", "🌋", "🏝️", "🌅", "🌆", "🏙️", "🗼", "🗽", "🏛️", "⛩️"],
  "✨ Symbols": ["✨", "⭐", "🌟", "💫", "🔥", "❤️", "💜", "💙", "💚", "🖤", "🤍", "♠️", "♦️", "♣️"],
  "🎨 Objects": ["🎨", "🖌️", "✏️", "📓", "📱", "💻", "🖥️", "⌚", "🔑", "🗝️", "🧰", "🔧", "⚙️", "🧬"],
};

interface Props {
  onInsert: (emoji: string) => void;
}

const InlineEmojiButton = ({ onInsert }: Props) => {
  const [open, setOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState(Object.keys(EMOJI_GROUPS)[0]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-muted"
          title="Insert emoji"
        >
          <Smile className="w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" className="w-72 p-3">
        <div className="flex gap-1 mb-2 overflow-x-auto pb-1">
          {Object.keys(EMOJI_GROUPS).map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-2 py-0.5 text-[10px] rounded-md whitespace-nowrap transition-all border ${
                activeCategory === cat
                  ? "bg-primary/10 border-primary/30 text-primary"
                  : "bg-muted border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {EMOJI_GROUPS[activeCategory].map(emoji => (
            <button
              key={emoji}
              onClick={() => { onInsert(emoji); setOpen(false); }}
              className="text-lg p-1 rounded hover:bg-primary/10 transition-colors"
            >
              {emoji}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default InlineEmojiButton;
