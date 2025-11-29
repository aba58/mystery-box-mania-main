import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Package, TrendingUp, Gift, Sparkles, ShoppingCart } from "lucide-react";
import { useNavigate } from "react-router-dom";
import StatCard from "@/components/StatCard";
import RarityBadge from "@/components/RarityBadge";
import heroImage from "@/assets/hero-box.jpg";
import { JsonRpcProvider } from "ethers";
import { getStats, getRewardConfigs, getRewardPool, type RewardConfigInfo } from "@/lib/contract";
import { getContractAddress, getRpcUrl } from "@/lib/contractConfig";

interface DashboardStats {
  totalSold: number;
  totalOpened: number;
  tierCounts: Record<"COMMON" | "RARE" | "EPIC" | "LEGENDARY", number>;
}

const Index = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [rewardConfigs, setRewardConfigs] = useState<RewardConfigInfo[]>([]);
  const [rewardPool, setRewardPool] = useState("0");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const contractAddress = getContractAddress();
    if (contractAddress === "0x0000000000000000000000000000000000000000") {
      setIsLoading(false);
      return;
    }

    let mounted = true;
    const provider = new JsonRpcProvider(getRpcUrl());

    const load = async () => {
      try {
        const [statsResult, pool, configs] = await Promise.all([
          getStats(contractAddress, provider),
          getRewardPool(contractAddress, provider),
          getRewardConfigs(contractAddress, provider),
        ]);

        if (!mounted) return;

        setStats({
          totalSold: Number(statsResult.totalSold),
          totalOpened: Number(statsResult.totalOpened),
          tierCounts: {
            COMMON: Number(statsResult.commonCount),
            RARE: Number(statsResult.rareCount),
            EPIC: Number(statsResult.epicCount),
            LEGENDARY: Number(statsResult.legendaryCount),
          },
        });
        setRewardPool(pool);
        setRewardConfigs(configs);
      } catch (error) {
        console.error("Failed to load dashboard stats:", error);
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, []);

  const openedPercentage =
    stats && stats.totalSold > 0
      ? Math.round((stats.totalOpened / stats.totalSold) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-muted/20">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-transparent to-transparent" />
        <div className="container mx-auto px-4 py-20">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <div className="inline-block px-4 py-2 rounded-full bg-primary/20 text-primary text-sm font-medium">
                🎁 Sepolia Testnet
              </div>
              <h1 className="text-5xl md:text-6xl font-bold leading-tight">
                Open Mystery Boxes,
                <span className="block bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
                  Win ETH Rewards
                </span>
              </h1>
              <p className="text-xl text-muted-foreground">
                Purchase NFT blind boxes, reveal your rarity tier, and claim your ETH rewards. 
                Each box contains a chance to win from common to legendary prizes.
              </p>
              <div className="flex flex-wrap gap-4">
                <Button
                  size="lg"
                  onClick={() => navigate("/buy")}
                  className="bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity text-lg px-8"
                >
                  <ShoppingCart className="mr-2 h-5 w-5" />
                  Buy a Box
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => navigate("/my-boxes")}
                  className="text-lg px-8"
                >
                  <Package className="mr-2 h-5 w-5" />
                  My Boxes
                </Button>
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-primary/20 to-secondary/20 rounded-3xl blur-3xl" />
              <img
                src={heroImage}
                alt="Mystery Box"
                className="relative rounded-3xl shadow-2xl w-full"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="container mx-auto px-4 py-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard
            title="Total Boxes Sold"
            value={stats ? stats.totalSold.toLocaleString() : (isLoading ? "..." : "0")}
            icon={Package}
            description="All-time sales"
          />
          <StatCard
            title="Boxes Opened"
            value={stats ? stats.totalOpened.toLocaleString() : (isLoading ? "..." : "0")}
            icon={Gift}
            description={
              stats
                ? `${openedPercentage}% opened`
                : isLoading
                ? "Loading..."
                : "No data"
            }
          />
          <StatCard
            title="Reward Pool"
            value={`${rewardPool} ETH`}
            icon={TrendingUp}
            description="Available rewards"
            highlight
          />
          <StatCard
            title="Legendary Drops"
            value={
              stats
                ? stats.tierCounts.LEGENDARY.toString()
                : isLoading
                ? "..."
                : "0"
            }
            icon={Sparkles}
            description="Ultra rare wins"
            highlight
          />
        </div>
      </section>

      {/* How It Works */}
      <section className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold mb-4">How It Works</h2>
          <p className="text-xl text-muted-foreground">
            Three simple steps to win ETH rewards
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              step: "1",
              title: "Purchase Box",
              description: "Buy a blind box NFT using ETH on Sepolia testnet",
              icon: "🛒",
            },
            {
              step: "2",
              title: "Open & Reveal",
              description: "Open your box to reveal the rarity tier and reward amount",
              icon: "🎁",
            },
            {
              step: "3",
              title: "Claim Rewards",
              description: "Claim your ETH rewards directly to your wallet",
              icon: "💰",
            },
          ].map((item) => (
            <Card key={item.step} className="p-8 text-center hover:border-primary/50 transition-colors">
              <div className="text-6xl mb-4">{item.icon}</div>
              <div className="text-5xl font-bold text-primary/20 mb-2">
                {item.step}
              </div>
              <h3 className="text-2xl font-bold mb-3">{item.title}</h3>
              <p className="text-muted-foreground">{item.description}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Reward Tiers */}
      <section className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold mb-4">Reward Tiers</h2>
          <p className="text-xl text-muted-foreground">
            Four rarity tiers with different reward ranges
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {isLoading ? (
            <Card className="p-8 flex items-center justify-center">
              <p className="text-muted-foreground">Loading reward tiers...</p>
            </Card>
          ) : rewardConfigs.length === 0 ? (
            <Card className="p-8 flex items-center justify-center">
              <p className="text-muted-foreground">No reward data available.</p>
            </Card>
          ) : (
            rewardConfigs.map((config) => (
              <Card
                key={config.tier}
                className="p-6 hover:border-primary/50 transition-all hover:scale-105"
              >
                <div className="flex justify-between items-start mb-4">
                  <RarityBadge tier={config.tier} />
                  <span className="text-sm font-semibold text-muted-foreground">
                    {config.probabilityPercent}%
                  </span>
                </div>
                <h3 className="text-xl font-bold mb-2">{config.name}</h3>
                <div className="p-4 rounded-lg bg-muted/50 mb-4">
                  <p className="text-sm text-muted-foreground mb-1">Reward Range</p>
                  <p className="text-lg font-bold">
                    {config.minAmount} - {config.maxAmount} ETH
                  </p>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Opened</span>
                  <span className="font-semibold">
                    {stats
                      ? stats.tierCounts[config.tier]
                      : 0}
                  </span>
                </div>
              </Card>
            ))
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-20">
        <Card className="p-12 text-center bg-gradient-to-br from-primary/10 via-secondary/5 to-accent/10 border-primary/20">
          <h2 className="text-4xl font-bold mb-4">Ready to Try Your Luck?</h2>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Connect your wallet and purchase your first mystery box. 
            Every box has a chance to win big!
          </p>
          <Button
            size="lg"
            onClick={() => navigate("/buy")}
            className="bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity text-lg px-12"
          >
            Get Started Now
          </Button>
        </Card>
      </section>
    </div>
  );
};

export default Index;
