import { Card } from "./ui/card";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string;
  highlight?: boolean;
}

const StatCard = ({ title, value, icon: Icon, description, highlight }: StatCardProps) => {
  return (
    <Card className={`p-6 ${highlight ? "border-primary/50 bg-primary/5" : ""}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm text-muted-foreground mb-1">{title}</p>
          <h3 className="text-3xl font-bold mb-1">{value}</h3>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>
        <div className={`p-3 rounded-lg ${highlight ? "bg-primary/20" : "bg-muted"}`}>
          <Icon className={`h-6 w-6 ${highlight ? "text-primary" : "text-muted-foreground"}`} />
        </div>
      </div>
    </Card>
  );
};

export default StatCard;
