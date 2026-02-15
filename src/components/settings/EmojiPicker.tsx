import { useState } from "react";

const EMOJI_CATEGORIES: Record<string, string[]> = {
  "😀 Faces": ["😀", "😎", "🤩", "😏", "🧐", "🤓", "😤", "🥶", "🔥", "💀", "👻", "🤖", "👽", "🎭"],
  "💰 Finance": ["💰", "💵", "💸", "📈", "📉", "💹", "🏦", "💳", "🪙", "💎", "🤑", "📊", "🧾", "💲"],
  "🎯 Trading": ["🎯", "🏆", "🥇", "⚡", "🚀", "📌", "🔔", "⏰", "🛡️", "⚖️", "🧲", "🎰", "🎲", "🃏"],
  "🌍 World": ["🌍", "🌎", "🌏", "🗺️", "🏔️", "🌋", "🏝️", "🌅", "🌆", "🏙️", "🗼", "🗽", "🏛️", "⛩️"],
  "🐾 Animals": ["🐂", "🐻", "🦅", "🐺", "🦁", "🦈", "🐉", "🦊", "🐸", "🦀", "🐙", "🦇", "🐍", "🦎"],
  "🎨 Objects": ["🎨", "🖌️", "✏️", "📓", "📱", "💻", "🖥️", "⌚", "🔑", "🗝️", "🧰", "🔧", "⚙️", "🧬"],
  "✨ Symbols": ["✨", "⭐", "🌟", "💫", "🔥", "❤️", "💜", "💙", "💚", "🖤", "🤍", "♠️", "♦️", "♣️"],
};

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}

const EmojiPicker = ({ onSelect, onClose }: EmojiPickerProps) => {
  const [activeCategory, setActiveCategory] = useState(Object.keys(EMOJI_CATEGORIES)[0]);

  return (
    <div className="absolute z-50 top-full left-0 mt-2 bg-card border border-border rounded-xl shadow-xl p-4 w-80">
      <div className="flex gap-1 mb-3 overflow-x-auto pb-1">
        {Object.keys(EMOJI_CATEGORIES).map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-2 py-1 text-xs rounded-lg whitespace-nowrap transition-all border ${
              activeCategory === cat
                ? "bg-primary/10 border-primary/30 text-primary"
                : "bg-muted border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {EMOJI_CATEGORIES[activeCategory].map((emoji) => (
          <button
            key={emoji}
            onClick={() => { onSelect(emoji); onClose(); }}
            className="text-xl p-1.5 rounded-lg hover:bg-primary/10 transition-colors"
          >
            {emoji}
          </button>
        ))}
      </div>
      <button
        onClick={onClose}
        className="mt-2 w-full text-xs text-muted-foreground hover:text-foreground py-1"
      >
        Close
      </button>
    </div>
  );
};

export default EmojiPicker;
