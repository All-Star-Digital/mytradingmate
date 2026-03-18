import { useState } from "react";
import { Smile } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const EMOJI_GROUPS: Record<string, string[]> = {
  "😀 Faces": ["😀", "😎", "🤩", "😏", "🧐", "🤓", "😤", "🥶", "🔥", "💀", "👻", "🤖", "👽", "🎭", "😊", "😂", "🥹", "😍", "🤔", "😱"],
  "👍 Hands": ["👍", "👎", "👏", "🤝", "✌️", "🤞", "🫶", "💪", "👋", "🙌", "🤙", "👊", "✊", "🤘", "👆", "👇", "👉", "👈", "☝️", "🫡"],
  "💰 Finance": ["💰", "💵", "💸", "📈", "📉", "💹", "🏦", "💳", "🪙", "💎", "🤑", "📊", "🧾", "💲"],
  "🎯 Trading": ["🎯", "🏆", "🥇", "⚡", "🚀", "📌", "🔔", "⏰", "🛡️", "⚖️", "🧲", "🎰", "🎲", "🃏"],
  "🌍 World": ["🌍", "🌎", "🌏", "🗺️", "🏔️", "🌋", "🏝️", "🌅", "🌆", "🏙️", "🗼", "🗽", "🏛️", "⛩️"],
  "✨ Symbols": ["✨", "⭐", "🌟", "💫", "🔥", "❤️", "💜", "💙", "💚", "🖤", "🤍", "♠️", "♦️", "♣️", "✅", "❌", "⚠️", "💯", "🎉", "🎊"],
  "🎨 Objects": ["🎨", "🖌️", "✏️", "📓", "📱", "💻", "🖥️", "⌚", "🔑", "🗝️", "🧰", "🔧", "⚙️", "🧬", "📧", "📩", "📬", "🎁", "📎", "🏷️"],
};

interface Props {
  onInsert: (emoji: string) => void;
  textareaRef?: React.RefObject<HTMLTextAreaElement>;
  stateSetter?: React.Dispatch<React.SetStateAction<string>>;
}

const InlineEmojiButton = ({ onInsert, textareaRef, stateSetter }: Props) => {
  const [open, setOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState(Object.keys(EMOJI_GROUPS)[0]);

  const handleInsert = (emoji: string) => {
    if (textareaRef?.current && stateSetter) {
      const ta = textareaRef.current;
      const start = ta.selectionStart ?? ta.value.length;
      const end = ta.selectionEnd ?? ta.value.length;
      const before = ta.value.slice(0, start);
      const after = ta.value.slice(end);
      stateSetter(before + emoji + after);
      setOpen(false);
      requestAnimationFrame(() => {
        ta.focus();
        const pos = start + emoji.length;
        ta.setSelectionRange(pos, pos);
      });
    } else {
      onInsert(emoji);
      setOpen(false);
    }
  };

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
      <PopoverContent side="top" align="end" className="w-72 p-3">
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
        <div className="grid grid-cols-7 gap-0.5 max-h-48 overflow-y-auto">
          {EMOJI_GROUPS[activeCategory].map(emoji => (
            <button
              key={emoji}
              onClick={() => handleInsert(emoji)}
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
