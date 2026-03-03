import { useState, useRef, useEffect } from 'react';
import { BUDGET_CHART_COLORS, setCategoryColor, getCategoryColor } from '@/lib/chartColors';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface CategoryColorPickerProps {
  categoryName: string;
  currentColor: string;
  onColorChange?: (newColor: string) => void;
}

export default function CategoryColorPicker({ categoryName, currentColor, onColorChange }: CategoryColorPickerProps) {
  const [open, setOpen] = useState(false);

  const handlePick = (color: string) => {
    setCategoryColor(categoryName, color);
    onColorChange?.(color);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="w-2.5 h-2.5 rounded-full shrink-0 cursor-pointer ring-offset-background hover:ring-2 hover:ring-primary/40 hover:ring-offset-1 transition-all"
          style={{ backgroundColor: currentColor }}
          title={`Change color for ${categoryName}`}
        />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2" align="start" side="top">
        <p className="text-[10px] text-muted-foreground mb-1.5 px-0.5">Pick colour for "{categoryName}"</p>
        <div className="grid grid-cols-8 gap-1">
          {BUDGET_CHART_COLORS.map((color, i) => (
            <button
              key={i}
              onClick={() => handlePick(color)}
              className="w-5 h-5 rounded-full border border-border hover:scale-125 transition-transform"
              style={{ backgroundColor: color, outline: color === currentColor ? '2px solid hsl(var(--primary))' : 'none', outlineOffset: '1px' }}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
