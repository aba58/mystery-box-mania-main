import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useWeb3 } from "@/contexts/Web3Context";
import { toast } from "@/hooks/use-toast";
import { ShoppingCart, Loader2 } from "lucide-react";
import RarityBadge from "@/components/RarityBadge";
import boxIcon from "@/assets/box-icon.png";
import { BrowserProvider, JsonRpcProvider } from "ethers";
import {
  purchaseBox,
  getBoxPrice,
  getRewardPool,
  getRewardConfigs,
  getRecentPurchases,
  type RewardConfigInfo,
  type PurchaseEventInfo,
} from "@/lib/contract";
import { getContractAddress, getRpcUrl } from "@/lib/contractConfig";

const BuyBox = () => {
  const { isConnected, isCorrectNetwork, account } = useWeb3();
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [boxPrice, setBoxPrice] = useState("0.01");
  const [rewardPool, setRewardPool] = useState("0");
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(true);
  const [isLoadingRewards, setIsLoadingRewards] = useState(true);
  const [isLoadingPurchases, setIsLoadingPurchases] = useState(true);
  const [rewardConfigs, setRewardConfigs] = useState<RewardConfigInfo[]>([]);
  const [recentPurchases, setRecentPurchases] = useState<PurchaseEventInfo[]>([]);

  // Load contract-related data whenever the connection state changes
  useEffect(() => {
    const contractAddress = getContractAddress();
    if (contractAddress === "0x0000000000000000000000000000000000000000") {
      setIsLoadingMetrics(false);
      setIsLoadingRewards(false);
      setIsLoadingPurchases(false);
      return;
    }

    let mounted = true;
    const loadData = async () => {
      try {
        setIsLoadingMetrics(true);
        setIsLoadingRewards(true);
        setIsLoadingPurchases(true);

        const provider =
          window.ethereum && isConnected
            ? new BrowserProvider(window.ethereum)
            : new JsonRpcProvider(getRpcUrl());

        const [price, pool, configs, purchases] = await Promise.all([
          getBoxPrice(contractAddress, provider),
          getRewardPool(contractAddress, provider),
          getRewardConfigs(contractAddress, provider),
          getRecentPurchases(contractAddress, provider, { limit: 5 }),
        ]);

        if (!mounted) return;

        setBoxPrice(price);
        setRewardPool(pool);
        setRewardConfigs(configs);
        setRecentPurchases(purchases);
      } catch (error: any) {
        console.error("Failed to load contract data:", error);
        toast({
          title: "Failed to load contract data",
          description: error.message || "Please verify that the contract address is correct",
          variant: "destructive",
        });
      } finally {
        if (!mounted) return;
        setIsLoadingMetrics(false);
        setIsLoadingRewards(false);
        setIsLoadingPurchases(false);
      }
    };

    loadData();
    return () => {
      mounted = false;
    };
  }, [isConnected]);

  const handlePurchase = async () => {
    if (!isConnected) {
      toast({
        title: "Wallet Not Connected",
        description: "Please connect your wallet to purchase a box",
        variant: "destructive",
      });
      return;
    }

    if (!isCorrectNetwork) {
      toast({
        title: "Wrong Network",
        description: "Please switch to Sepolia testnet",
        variant: "destructive",
      });
      return;
    }

    if (!window.ethereum) {
      toast({
        title: "MetaMask Not Found",
        description: "Please install MetaMask",
        variant: "destructive",
      });
      return;
    }

    const contractAddress = getContractAddress();
    
    if (contractAddress === "0x0000000000000000000000000000000000000000") {
      toast({
        title: "Contract address missing",
        description: "Please set VITE_CONTRACT_ADDRESS in your .env file",
        variant: "destructive",
      });
      return;
    }

    setIsPurchasing(true);
    
    try {
      const provider = new BrowserProvider(window.ethereum);
      const result = await purchaseBox(contractAddress, provider, boxPrice);
      
      toast({
        title: "Purchase successful! 🎉",
        description: `Your mystery box #${result.tokenId} has been minted. Visit "My Boxes" to open it!`,
      });
      
      // Refresh reward pool data after a successful purchase
      const pool = await getRewardPool(contractAddress, provider);
      setRewardPool(pool);
    } catch (error: any) {
      console.error("Purchase error:", error);
      toast({
        title: "Purchase Failed",
        description: error.reason || error.message || "Transaction failed",
        variant: "destructive",
      });
    } finally {
      setIsPurchasing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="text-center mb-12">
            <h1 className="text-5xl font-bold mb-4">
              Purchase Mystery Box
            </h1>
            <p className="text-xl text-muted-foreground">
              Buy a blind box NFT and win ETH rewards
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-8 mb-12">
            {/* Purchase Card */}
            <Card className="p-8">
              <div className="flex justify-center mb-8">
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-r from-primary/30 to-secondary/30 rounded-full blur-2xl" />
                  <img
                    src={boxIcon}
                    alt="Mystery Box"
                    className="relative w-48 h-48 object-contain animate-glow"
                  />
                </div>
              </div>

              <div className="space-y-6">
                <div className="p-6 rounded-lg bg-muted/50 border border-border">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-muted-foreground">Box Price</span>
                    {isLoadingMetrics ? (
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    ) : (
                    <span className="text-3xl font-bold">{boxPrice} ETH</span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    One-time purchase on Sepolia testnet
                  </p>
                </div>

                <div className="p-6 rounded-lg bg-primary/5 border border-primary/20">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-muted-foreground">Current Reward Pool</span>
                    {isLoadingMetrics ? (
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    ) : (
                    <span className="text-2xl font-bold text-primary">{rewardPool} ETH</span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Total available rewards for winners
                  </p>
                </div>

                {!isConnected && (
                  <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-center">
                    <p className="text-sm text-destructive">
                      Please connect your wallet to purchase
                    </p>
                  </div>
                )}

                {isConnected && !isCorrectNetwork && (
                  <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-center">
                    <p className="text-sm text-destructive">
                      Please switch to Sepolia testnet
                    </p>
                  </div>
                )}

                <Button
                  size="lg"
                  onClick={handlePurchase}
                  disabled={!isConnected || !isCorrectNetwork || isPurchasing}
                  className="w-full bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity text-lg py-6"
                >
                  {isPurchasing ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="mr-2 h-5 w-5" />
                      Purchase Box for {boxPrice} ETH
                    </>
                  )}
                </Button>

                {isConnected && account && (
                  <p className="text-center text-sm text-muted-foreground">
                    Connected: {account.slice(0, 6)}...{account.slice(-4)}
                  </p>
                )}
              </div>
            </Card>

            {/* Reward Info */}
            <div className="space-y-6">
              <Card className="p-6">
                <h3 className="text-2xl font-bold mb-6">Reward Probabilities</h3>
                <div className="space-y-4">
                  {isLoadingRewards ? (
                    <div className="flex justify-center py-6">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : rewardConfigs.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Reward configuration is not available yet. Please try again later.
                    </p>
                  ) : (
                    rewardConfigs.map((config) => (
                    <div
                      key={config.tier}
                      className="p-4 rounded-lg bg-muted/50 border border-border hover:border-primary/50 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <RarityBadge tier={config.tier} />
                        <span className="text-lg font-bold text-primary">
                            {config.probabilityPercent}%
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Reward Range</span>
                          <span className="font-semibold">
                            {config.minAmount} - {config.maxAmount} ETH
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>

              <Card className="p-6 bg-gradient-to-br from-primary/10 to-secondary/10 border-primary/20">
                <h3 className="text-xl font-bold mb-4">💡 How It Works</h3>
                <ol className="space-y-3 text-sm">
                  <li className="flex gap-3">
                    <span className="font-bold text-primary">1.</span>
                    <span>Purchase a mystery box NFT with {boxPrice} ETH</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-bold text-primary">2.</span>
                    <span>Go to "My Boxes" and open your box</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-bold text-primary">3.</span>
                    <span>Reveal your rarity tier and reward amount</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-bold text-primary">4.</span>
                    <span>Claim your ETH rewards directly to your wallet</span>
                  </li>
                </ol>
              </Card>
            </div>
          </div>

          {/* Recent Purchases Section */}
          <Card className="p-8">
            <h3 className="text-2xl font-bold mb-6">Recent Purchases</h3>
            <div className="space-y-4">
              {isLoadingPurchases ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : recentPurchases.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No on-chain purchase records yet. Be the first player!
                </p>
              ) : (
                recentPurchases.map((purchase) => (
                <div
                    key={purchase.txHash}
                  className="flex items-center justify-between p-4 rounded-lg bg-muted/50"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                      <ShoppingCart className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                        <p className="font-semibold">
                          {purchase.buyer.slice(0, 6)}...{purchase.buyer.slice(-4)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(purchase.timestamp * 1000).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="block text-sm font-semibold text-primary">
                        #{purchase.tokenId}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {purchase.price} ETH
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default BuyBox;
