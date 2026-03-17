import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Paintbrush } from "lucide-react";

const PRESET_COLORS = [
  // Blues
  "hsl(217, 91%, 60%)", "hsl(221, 83%, 53%)", "hsl(224, 76%, 48%)",
  // Purples
  "hsl(262, 83%, 58%)", "hsl(271, 81%, 56%)", "hsl(280, 68%, 51%)",
  // Pinks
  "hsl(330, 81%, 60%)", "hsl(340, 82%, 52%)", "hsl(350, 89%, 60%)",
  // Reds
  "hsl(0, 84%, 60%)", "hsl(15, 75%, 55%)", "hsl(25, 95%, 53%)",
  // Greens
  "hsl(142, 71%, 45%)", "hsl(160, 84%, 39%)", "hsl(173, 80%, 40%)",
  // Teals & Cyans
  "hsl(189, 94%, 43%)", "hsl(199, 89%, 48%)", "hsl(210, 100%, 56%)",
  // Warm
  "hsl(38, 92%, 50%)", "hsl(45, 93%, 47%)", "hsl(48, 96%, 53%)",
  // Neutrals
  "hsl(0, 0%, 15%)", "hsl(0, 0%, 40%)", "hsl(0, 0%, 80%)",
];

interface Props {
  value: string;
  onChange: (color: string) => void;
}

const HeroColorPicker = ({ value, onChange }: Props) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="w-10 h-10 rounded-lg border-2 border-border hover:border-primary/50 transition-all shrink-0 flex items-center justify-center"
            style={{ backgroundColor: value || "hsl(217, 91%, 60%)" }}
            title="Pick color"
          >
            <Paintbrush className="w-4 h-4 text-white drop-shadow-md" />
          </button>
        </PopoverTrigger>
        <PopoverContent side="bottom" align="start" className="w-64 p-3">
          <p className="text-xs font-semibold text-foreground mb-2">Hero Accent Color</p>
          <div className="grid grid-cols-6 gap-1.5 mb-3">
            {PRESET_COLORS.map(color => (
              <button
                key={color}
                onClick={() => { onChange(color); setOpen(false); }}
                className="w-8 h-8 rounded-lg border-2 transition-all hover:scale-110"
                style={{
                  backgroundColor: color,
                  borderColor: value === color ? "#fff" : "transparent",
                  boxShadow: value === color ? "0 0 0 2px hsl(var(--primary))" : "none",
                }}
              />
            ))}
          </div>
          <Input
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder="hsl(217, 91%, 60%)"
            className="text-xs font-mono"
          />
        </PopoverContent>
      </Popover>
      <Input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder="hsl(217, 91%, 60%)"
        className="font-mono flex-1"
      />
    </div>
  );
};

export default HeroColorPicker;
