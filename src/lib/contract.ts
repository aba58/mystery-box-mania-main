/**
 * Contract interaction helpers
 */
import {
  Contract,
  BrowserProvider,
  JsonRpcProvider,
  formatEther,
  parseEther,
} from 'ethers';

// Contract ABI subset that contains the methods used by the dApp
export const BLIND_BOX_ABI = [
  'function purchaseBox() external payable',
  'function openBox(uint256 tokenId) external',
  'function claimReward(uint256 tokenId) external',
  'function boxPrice() external view returns (uint256)',
  'function totalSold() external view returns (uint256)',
  'function totalOpened() external view returns (uint256)',
  'function rewardPool() external view returns (uint256)',
  'function tierCounts(uint8) external view returns (uint256)',
  'function getUserBoxes(address) external view returns (uint256[])',
  'function getBoxInfo(uint256) external view returns (tuple(uint256 tokenId, address owner, uint8 status, uint256 purchaseTime, uint8 rewardTier, uint256 rewardAmount, bool rewardClaimed))',
  'function getStats() external view returns (uint256[6])',
  'function getRewardConfig(uint8 tier) external view returns (tuple(uint256 probability, uint256 minAmount, uint256 maxAmount, string name))',
  'event BoxPurchased(address indexed buyer, uint256 indexed tokenId, uint256 price, uint256 timestamp)',
  'event BoxOpened(address indexed opener, uint256 indexed tokenId, uint8 tier, uint256 rewardAmount, uint256 timestamp)',
  'event RewardClaimed(address indexed claimer, uint256 indexed tokenId, uint8 tier, uint256 amount, uint256 timestamp)',
] as const;

const TIER_LABELS = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY'] as const;
export type TierLabel = typeof TIER_LABELS[number];

export interface RewardConfigInfo {
  tier: TierLabel;
  name: string;
  probabilityBps: string;
  probabilityPercent: string;
  minAmount: string;
  maxAmount: string;
}

export interface PurchaseEventInfo {
  buyer: string;
  tokenId: string;
  price: string;
  timestamp: number;
  blockNumber: number;
  txHash: string;
}

type ReadProvider = BrowserProvider | JsonRpcProvider;

/**
 * Get a contract instance
 */
export function getContract(
  contractAddress: string,
  signerOrProvider: BrowserProvider | JsonRpcProvider | any
) {
  return new Contract(contractAddress, BLIND_BOX_ABI, signerOrProvider);
}

/**
 * Purchase a mystery box
 */
export async function purchaseBox(
  contractAddress: string,
  provider: BrowserProvider,
  boxPrice: string
) {
  const signer = await provider.getSigner();
  const contract = getContract(contractAddress, signer);
  
  const tx = await contract.purchaseBox({
    value: parseEther(boxPrice),
  });
  
  const receipt = await tx.wait();
  
  // Find the BoxPurchased event inside the receipt logs
  const event = receipt.logs.find((log: any) => {
    try {
      const parsed = contract.interface.parseLog(log);
      return parsed?.name === 'BoxPurchased';
    } catch {
      return false;
    }
  });
  
  if (event) {
    const parsed = contract.interface.parseLog(event);
    return {
      tokenId: parsed?.args[1].toString(),
      txHash: receipt.hash,
    };
  }
  
  return { txHash: receipt.hash };
}

/**
 * Open a mystery box
 */
export async function openBox(
  contractAddress: string,
  provider: BrowserProvider,
  tokenId: string
) {
  const signer = await provider.getSigner();
  const contract = getContract(contractAddress, signer);
  
  const tx = await contract.openBox(tokenId);
  const receipt = await tx.wait();
  
  // Find the BoxOpened event inside the receipt logs
  const event = receipt.logs.find((log: any) => {
    try {
      const parsed = contract.interface.parseLog(log);
      return parsed?.name === 'BoxOpened';
    } catch {
      return false;
    }
  });
  
  if (event) {
    const parsed = contract.interface.parseLog(event);
    return {
      tier: parsed?.args[2],
      rewardAmount: formatEther(parsed?.args[3] || 0n),
      txHash: receipt.hash,
    };
  }
  
  return { txHash: receipt.hash };
}

/**
 * Claim rewards for a specific token
 */
export async function claimReward(
  contractAddress: string,
  provider: BrowserProvider,
  tokenId: string
) {
  const signer = await provider.getSigner();
  const contract = getContract(contractAddress, signer);
  
  const tx = await contract.claimReward(tokenId);
  const receipt = await tx.wait();
  
  return { txHash: receipt.hash };
}

/**
 * Fetch metadata for a mystery box
 */
export async function getBoxInfo(
  contractAddress: string,
  provider: ReadProvider,
  tokenId: string
) {
  const contract = getContract(contractAddress, provider);
  const info = await contract.getBoxInfo(tokenId);
  
  return {
    tokenId: info.tokenId.toString(),
    owner: info.owner,
    status: info.status === 0 ? 'UNOPENED' : 'OPENED',
    purchaseTime: new Date(Number(info.purchaseTime) * 1000).toLocaleString(),
    rewardTier: getTierName(info.rewardTier),
    rewardAmount: formatEther(info.rewardAmount || 0n),
    rewardClaimed: info.rewardClaimed,
  };
}

/**
 * Get all mystery boxes owned by a user
 */
export async function getUserBoxes(
  contractAddress: string,
  provider: ReadProvider,
  userAddress: string
) {
  const contract = getContract(contractAddress, provider);
  const tokenIds = await contract.getUserBoxes(userAddress);
  
  return tokenIds.map((id: bigint) => id.toString());
}

/**
 * Fetch global contract statistics
 */
export async function getStats(
  contractAddress: string,
  provider: ReadProvider
) {
  const contract = getContract(contractAddress, provider);
  const stats = await contract.getStats();
  
  return {
    totalSold: stats[0].toString(),
    totalOpened: stats[1].toString(),
    commonCount: stats[2].toString(),
    rareCount: stats[3].toString(),
    epicCount: stats[4].toString(),
    legendaryCount: stats[5].toString(),
  };
}

/**
 * Get the current box price in ETH
 */
export async function getBoxPrice(
  contractAddress: string,
  provider: ReadProvider
) {
  const contract = getContract(contractAddress, provider);
  const price = await contract.boxPrice();
  return formatEther(price);
}

/**
 * Get the reward pool balance
 */
export async function getRewardPool(
  contractAddress: string,
  provider: ReadProvider
) {
  const contract = getContract(contractAddress, provider);
  const pool = await contract.rewardPool();
  return formatEther(pool);
}

/**
 * Fetch reward configuration for each tier
 */
export async function getRewardConfigs(
  contractAddress: string,
  provider: ReadProvider
): Promise<RewardConfigInfo[]> {
  const contract = getContract(contractAddress, provider);
  const configs = await Promise.all(
    TIER_LABELS.map((_, idx) => contract.getRewardConfig(idx))
  );

  return configs.map((config, idx) => {
    const minAmount = formatEther(config.minAmount || 0n);
    const maxAmount = formatEther(config.maxAmount || 0n);
    const probability = Number(config.probability ?? 0n);
    const probabilityPercent = (probability / 100).toFixed(2);

    return {
      tier: TIER_LABELS[idx],
      name: config.name,
      probabilityBps: probability.toString(),
      probabilityPercent,
      minAmount,
      maxAmount,
    };
  });
}

/**
 * Fetch recent purchase events
 */
export async function getRecentPurchases(
  contractAddress: string,
  provider: ReadProvider,
  options: { limit?: number; lookbackBlocks?: number } = {}
): Promise<PurchaseEventInfo[]> {
  const contract = getContract(contractAddress, provider);
  const limit = options.limit ?? 5;
  const lookbackBlocks = options.lookbackBlocks ?? 5000;

  const latestBlock = Number(await provider.getBlockNumber());
  const fromBlock = Math.max(latestBlock - lookbackBlocks, 0);

  const filter = contract.filters.BoxPurchased();
  const events = await contract.queryFilter(filter, fromBlock, latestBlock);
  const recentEvents = events.slice(-limit).reverse();

  const enriched = await Promise.all(
    recentEvents.map(async (event) => {
      const blockNumber = Number(event.blockNumber ?? 0);
      const block = await provider.getBlock(blockNumber);

      return {
        buyer: event.args?.buyer ?? event.args?.[0] ?? '0x0',
        tokenId: (event.args?.tokenId ?? event.args?.[1] ?? 0n).toString(),
        price: formatEther(event.args?.price ?? event.args?.[2] ?? 0n),
        timestamp: Number(block?.timestamp ?? Date.now() / 1000),
        blockNumber,
        txHash: event.transactionHash,
      };
    })
  );

  return enriched;
}

/**
 * Convert a tier index to a label
 */
function getTierName(tier: number): 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY' {
  const tiers = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY'];
  return tiers[tier] as 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';
}

export type { RewardConfigInfo, PurchaseEventInfo };

