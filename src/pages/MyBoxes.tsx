import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useWeb3 } from "@/contexts/Web3Context";
import { toast } from "@/hooks/use-toast";
import { Package, Gift, Loader2, Sparkles } from "lucide-react";
import RarityBadge from "@/components/RarityBadge";
import { Badge } from "@/components/ui/badge";
import boxIcon from "@/assets/box-icon.png";
import { BrowserProvider } from "ethers";
import { getUserBoxes, getBoxInfo, openBox, claimReward } from "@/lib/contract";
import { getContractAddress } from "@/lib/contractConfig";

interface Box {
  tokenId: string;
  status: "UNOPENED" | "OPENED";
  purchaseTime: string;
  rewardTier?: "COMMON" | "RARE" | "EPIC" | "LEGENDARY";
  rewardAmount?: string;
  rewardClaimed: boolean;
}

const MyBoxes = () => {
  const { isConnected, account } = useWeb3();
  const [openingBox, setOpeningBox] = useState<string | null>(null);
  const [claimingBox, setClaimingBox] = useState<string | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load the mystery boxes owned by the connected user
  useEffect(() => {
    if (!isConnected || !account || !window.ethereum) {
      setBoxes([]);
      setIsLoading(false);
      return;
    }

    const contractAddress = getContractAddress();
    
    if (contractAddress === "0x0000000000000000000000000000000000000000") {
      setIsLoading(false);
      return;
    }

    const loadBoxes = async () => {
      try {
        setIsLoading(true);
        const provider = new BrowserProvider(window.ethereum);
        
        const tokenIds = await getUserBoxes(contractAddress, provider, account);
        
        const boxPromises = tokenIds.map((tokenId) =>
          getBoxInfo(contractAddress, provider, tokenId)
        );
        
        const boxInfos = await Promise.all(boxPromises);
        setBoxes(boxInfos);
      } catch (error: any) {
        console.error("Failed to load boxes:", error);
        toast({
          title: "Failed to load boxes",
          description: error.message || "Please verify your wallet connection and contract address",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    loadBoxes();
  }, [isConnected, account]);

  const handleOpenBox = async (tokenId: string) => {
    if (!window.ethereum) {
      toast({
        title: "MetaMask Not Found",
        description: "Please install MetaMask",
        variant: "destructive",
      });
      return;
    }

    setOpeningBox(tokenId);

    try {
      const contractAddress = getContractAddress();
      const provider = new BrowserProvider(window.ethereum);
      const result = await openBox(contractAddress, provider, tokenId);
      
      // Refresh the box details after opening
      const boxInfo = await getBoxInfo(contractAddress, provider, tokenId);
      setBoxes((prev) =>
        prev.map((box) =>
          box.tokenId === tokenId ? boxInfo : box
        )
      );

      toast({
        title: `${boxInfo.rewardTier} mystery box opened! 🎉`,
        description: `You received ${boxInfo.rewardAmount} ETH and can claim it now.`,
      });
    } catch (error: any) {
      console.error("Open box error:", error);
      toast({
        title: "Opening Failed",
        description: error.reason || error.message || "Transaction failed",
        variant: "destructive",
      });
    } finally {
      setOpeningBox(null);
    }
  };

  const handleClaimReward = async (tokenId: string) => {
    if (!window.ethereum) {
      toast({
        title: "MetaMask Not Found",
        description: "Please install MetaMask",
        variant: "destructive",
      });
      return;
    }

    setClaimingBox(tokenId);

    try {
      const contractAddress = getContractAddress();
      const provider = new BrowserProvider(window.ethereum);
      await claimReward(contractAddress, provider, tokenId);

      // Refresh the box details after claiming rewards
      const boxInfo = await getBoxInfo(contractAddress, provider, tokenId);
      setBoxes((prev) =>
        prev.map((box) =>
          box.tokenId === tokenId ? boxInfo : box
        )
      );

      const box = boxes.find((b) => b.tokenId === tokenId);
      toast({
        title: "Reward claimed! 💰",
        description: `${box?.rewardAmount || boxInfo.rewardAmount} ETH has been sent to your wallet.`,
      });
    } catch (error: any) {
      console.error("Claim reward error:", error);
      toast({
        title: "Claim Failed",
        description: error.reason || error.message || "Transaction failed",
        variant: "destructive",
      });
    } finally {
      setClaimingBox(null);
    }
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 flex items-center justify-center">
        <Card className="p-12 text-center max-w-md">
          <Package className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">Connect Your Wallet</h2>
          <p className="text-muted-foreground">
            Please connect your wallet to view your mystery boxes
          </p>
        </Card>
      </div>
    );
  }

  const unopenedBoxes = boxes.filter((b) => b.status === "UNOPENED");
  const openedBoxes = boxes.filter((b) => b.status === "OPENED");
  const unclaimedRewards = openedBoxes.filter((b) => !b.rewardClaimed);

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-12">
            <h1 className="text-5xl font-bold mb-4">My Mystery Boxes</h1>
            <p className="text-xl text-muted-foreground">
              Open your boxes and claim your rewards
            </p>
          </div>

          {/* Summary Cards */}
          <div className="grid sm:grid-cols-3 gap-6 mb-12">
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Total Boxes</p>
                  <p className="text-3xl font-bold">{boxes.length}</p>
                </div>
                <Package className="h-8 w-8 text-primary" />
              </div>
            </Card>
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Unopened</p>
                  <p className="text-3xl font-bold">{unopenedBoxes.length}</p>
                </div>
                <Gift className="h-8 w-8 text-secondary" />
              </div>
            </Card>
            <Card className="p-6 bg-primary/5 border-primary/20">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Unclaimed Rewards</p>
                  <p className="text-3xl font-bold text-primary">{unclaimedRewards.length}</p>
                </div>
                <Sparkles className="h-8 w-8 text-primary" />
              </div>
            </Card>
          </div>

          {isLoading ? (
            <Card className="p-12 text-center">
              <Loader2 className="h-16 w-16 text-muted-foreground mx-auto mb-4 animate-spin" />
              <h3 className="text-2xl font-bold mb-2">Loading Your Boxes...</h3>
              <p className="text-muted-foreground">
                Please wait while we fetch your mystery boxes
              </p>
            </Card>
          ) : boxes.length === 0 ? (
            <Card className="p-12 text-center">
              <Package className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-2xl font-bold mb-2">No Boxes Yet</h3>
              <p className="text-muted-foreground mb-6">
                You haven't purchased any mystery boxes yet. Get started now!
              </p>
              <Button
                size="lg"
                onClick={() => (window.location.href = "/buy")}
                className="bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity"
              >
                Buy Your First Box
              </Button>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {boxes.map((box) => (
                <Card key={box.tokenId} className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold mb-1">#{box.tokenId}</h3>
                      <p className="text-sm text-muted-foreground">
                        {box.purchaseTime}
                      </p>
                    </div>
                    {box.status === "UNOPENED" ? (
                      <Badge variant="outline">Unopened</Badge>
                    ) : box.rewardClaimed ? (
                      <Badge variant="outline" className="bg-muted">
                        Claimed
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-primary/20 text-primary border-primary/50">
                        Ready
                      </Badge>
                    )}
                  </div>

                  <div className="flex justify-center mb-6">
                    <img
                      src={boxIcon}
                      alt="Box"
                      className={`w-32 h-32 object-contain ${
                        box.status === "UNOPENED" ? "animate-glow" : ""
                      }`}
                    />
                  </div>

                  {box.status === "OPENED" && box.rewardTier && (
                    <div className="mb-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Rarity</span>
                        <RarityBadge tier={box.rewardTier} />
                      </div>
                      <div className="p-4 rounded-lg bg-muted/50 border border-border">
                        <p className="text-sm text-muted-foreground mb-1">Reward Amount</p>
                        <p className="text-2xl font-bold">{box.rewardAmount} ETH</p>
                      </div>
                    </div>
                  )}

                  {box.status === "UNOPENED" ? (
                    <Button
                      onClick={() => handleOpenBox(box.tokenId)}
                      disabled={openingBox === box.tokenId}
                      className="w-full bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity"
                    >
                      {openingBox === box.tokenId ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Opening...
                        </>
                      ) : (
                        <>
                          <Gift className="mr-2 h-4 w-4" />
                          Open Box
                        </>
                      )}
                    </Button>
                  ) : box.rewardClaimed ? (
                    <Button disabled variant="outline" className="w-full">
                      Reward Claimed ✓
                    </Button>
                  ) : (
                    <Button
                      onClick={() => handleClaimReward(box.tokenId)}
                      disabled={claimingBox === box.tokenId}
                      className="w-full bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity"
                    >
                      {claimingBox === box.tokenId ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Claiming...
                        </>
                      ) : (
                        <>
                          <Sparkles className="mr-2 h-4 w-4" />
                          Claim {box.rewardAmount} ETH
                        </>
                      )}
                    </Button>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MyBoxes;
