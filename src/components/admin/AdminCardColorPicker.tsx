import { useState } from "react";
import { Palette } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const VIBRANT_COLORS = [
  // Row 1 - Bright
  "#FF3B7A", "#FF6B35", "#FFD23F", "#06D6A0", "#00E5FF",
  "#3B82F6", "#8B5CF6", "#EC4899", "#F43F5E", "#14B8A6",
  // Row 2 - Electric
  "#FF0080", "#FF4500", "#FFE600", "#00FF88", "#00BFFF",
  "#6366F1", "#A855F7", "#F472B6", "#FB7185", "#2DD4BF",
  // Row 3 - Deep
  "#BE185D", "#EA580C", "#CA8A04", "#059669", "#0891B2",
  "#2563EB", "#7C3AED", "#DB2777", "#E11D48", "#0D9488",
];

interface AdminCardColorPickerProps {
  cardKey: string;
  currentColor?: string;
  onColorChange: (key: string, color: string) => void;
}

export default function AdminCardColorPicker({ cardKey, currentColor, onColorChange }: AdminCardColorPickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          onClick={(e) => { e.stopPropagation(); setOpen(true); }}
          className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10 hover:scale-110"
          style={{ backgroundColor: currentColor ? currentColor + "33" : "rgba(255,255,255,0.1)" }}
          title="Change color"
        >
          <Palette className="w-3 h-3" style={{ color: currentColor || "currentColor" }} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        className="w-56 p-3"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-xs font-semibold text-foreground mb-2">Card Color</p>
        <div className="grid grid-cols-5 gap-1.5">
          {VIBRANT_COLORS.map((color) => (
            <button
              key={color}
              onClick={(e) => { e.stopPropagation(); onColorChange(cardKey, color); setOpen(false); }}
              className="w-8 h-8 rounded-lg border-2 transition-all hover:scale-110"
              style={{
                backgroundColor: color,
                borderColor: currentColor === color ? "#fff" : "transparent",
              }}
            />
          ))}
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onColorChange(cardKey, ""); setOpen(false); }}
          className="mt-2 w-full text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
        >
          Reset to default
        </button>
      </PopoverContent>
    </Popover>
  );
}
