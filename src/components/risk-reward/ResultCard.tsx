interface ResultCardProps {
  label: string;
  value: string;
  textClass?: string;
  borderClass?: string;
  size?: "lg" | "md";
  subtitle?: string;
}

const ResultCard = ({
  label,
  value,
  textClass = "text-foreground",
  borderClass = "border-border",
  size = "md",
  subtitle,
}: ResultCardProps) => (
  <div className={`bg-card border rounded-lg p-6 ${borderClass}`}>
    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
    <p className={`font-bold font-mono ${size === "lg" ? "text-4xl" : "text-2xl"} ${textClass}`}>
      {value}
    </p>
    {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
  </div>
);

export default ResultCard;
