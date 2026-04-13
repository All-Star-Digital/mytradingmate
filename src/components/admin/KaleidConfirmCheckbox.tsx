import React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface KaleidConfirmCheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  confirmedAt?: string | null;
  className?: string;
}

const KaleidConfirmCheckbox: React.FC<KaleidConfirmCheckboxProps> = ({ checked, onCheckedChange, confirmedAt, className }) => {
  return (
    <div className={cn("flex items-start gap-3 border border-border rounded-lg p-3", className)}>
      <Checkbox
        id="kaleid-confirm"
        checked={checked}
        onCheckedChange={(c) => onCheckedChange(c === true)}
        className="mt-0.5"
      />
      <div className="flex-1">
        <label htmlFor="kaleid-confirm" className="text-xs leading-relaxed cursor-pointer">
          I confirm this has been recorded in <span className="font-semibold text-primary">Kaleid Software</span>
        </label>
        {checked && confirmedAt && (
          <p className="text-[10px] text-muted-foreground mt-1">
            ✅ Confirmed: {format(new Date(confirmedAt), "dd MMM yyyy 'at' HH:mm")}
          </p>
        )}
      </div>
    </div>
  );
};

export default KaleidConfirmCheckbox;
