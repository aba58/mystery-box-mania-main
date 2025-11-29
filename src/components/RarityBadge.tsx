import { Badge } from "./ui/badge";

interface RarityBadgeProps {
  tier: "COMMON" | "RARE" | "EPIC" | "LEGENDARY";
  className?: string;
}

const RarityBadge = ({ tier, className = "" }: RarityBadgeProps) => {
  const rarityStyles = {
    COMMON: "bg-rarity-common/20 text-rarity-common border-rarity-common/50",
    RARE: "bg-rarity-rare/20 text-rarity-rare border-rarity-rare/50",
    EPIC: "bg-rarity-epic/20 text-rarity-epic border-rarity-epic/50",
    LEGENDARY: "bg-rarity-legendary/20 text-rarity-legendary border-rarity-legendary/50 animate-glow",
  };

  return (
    <Badge variant="outline" className={`${rarityStyles[tier]} ${className}`}>
      {tier}
    </Badge>
  );
};

export default RarityBadge;
