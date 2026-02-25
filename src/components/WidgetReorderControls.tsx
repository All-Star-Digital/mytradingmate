import { ArrowUp, ArrowDown, GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface WidgetReorderControlsProps {
  id: string;
  isFirst: boolean;
  isLast: boolean;
  onMoveUp: (id: string) => void;
  onMoveDown: (id: string) => void;
}

export function WidgetReorderControls({ id, isFirst, isLast, onMoveUp, onMoveDown }: WidgetReorderControlsProps) {
  return (
    <div className="flex items-center gap-0.5 mr-2">
      <GripVertical className="h-4 w-4 text-muted-foreground/50" />
      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onMoveUp(id); }} disabled={isFirst}>
        <ArrowUp className="h-3.5 w-3.5" />
      </Button>
      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onMoveDown(id); }} disabled={isLast}>
        <ArrowDown className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

interface ReorderToggleProps {
  isReordering: boolean;
  onToggle: () => void;
  onReset: () => void;
}

export function ReorderToggle({ isReordering, onToggle, onReset }: ReorderToggleProps) {
  return (
    <div className="flex items-center gap-1.5">
      <Button variant={isReordering ? 'default' : 'outline'} size="sm" className="gap-1.5 text-xs h-8" onClick={onToggle}>
        <GripVertical className="h-3.5 w-3.5" />
        {isReordering ? 'Done' : 'Reorder'}
      </Button>
      {isReordering && (
        <Button variant="ghost" size="sm" className="text-xs h-8 text-muted-foreground" onClick={onReset}>
          Reset
        </Button>
      )}
    </div>
  );
}
