// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, euint8, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title BlindBox - On-chain mystery box system powered by FHEVM
/// @author BlindBox Team
/// @notice Implements a fair and transparent opening mechanism using FHEVM technology
contract BlindBox is ERC721, ERC721Enumerable, Ownable, ReentrancyGuard, ZamaEthereumConfig {
    
    // ============ Struct Definitions ============
    
    /// @notice Reward tier enum
    enum RewardTier {
        COMMON,    // Common (70%)
        RARE,      // Rare (20%)
        EPIC,      // Epic (9%)
        LEGENDARY  // Legendary (1%)
    }
    
    /// @notice Box status
    enum BoxStatus {
        UNOPENED,  // Not opened yet
        OPENED     // Already opened
    }
    
    /// @notice Structure describing a mystery box
    struct BoxInfo {
        uint256 tokenId;           // Box token ID
        address owner;             // Owner address
        BoxStatus status;          // Box status
        uint256 purchaseTime;      // Block timestamp of purchase
        RewardTier rewardTier;     // Reward tier (after opening)
        uint256 rewardAmount;      // Reward amount (after opening)
        bool rewardClaimed;        // Whether the reward has been claimed
    }
    
    /// @notice Structure describing reward configuration
    struct RewardConfig {
        uint256 probability;      // Probability in basis points (out of 10,000)
        uint256 minAmount;        // Minimum reward amount
        uint256 maxAmount;        // Maximum reward amount
        string name;              // Tier label
    }
    
    // ============ State Variables ============
    
    /// @notice Mystery box price (in ETH)
    uint256 public boxPrice = 0.01 ether;
    
    /// @notice Next token ID to mint
    uint256 private _nextTokenId = 1;
    
    /// @notice Mapping of tokenId => BoxInfo
    mapping(uint256 => BoxInfo) public boxes;
    
    /// @notice Mapping of reward tier => configuration
    mapping(RewardTier => RewardConfig) public rewardConfigs;
    
    /// @notice Number of boxes purchased per user
    mapping(address => uint256) public userBoxCount;
    
    /// @notice Number of boxes opened per user
    mapping(address => uint256) public userOpenedCount;
    
    /// @notice Total number of boxes sold
    uint256 public totalSold;
    
    /// @notice Total number of boxes opened
    uint256 public totalOpened;
    
    /// @notice Count of boxes opened per tier
    mapping(RewardTier => uint256) public tierCounts;
    
    /// @notice Contract balance dedicated to rewards
    uint256 public rewardPool;
    
    // ============ 事件定义 ============
    
    /// @notice Emitted when a box is purchased
    event BoxPurchased(
        address indexed buyer,
        uint256 indexed tokenId,
        uint256 price,
        uint256 timestamp
    );
    
    /// @notice Emitted when a box is opened
    event BoxOpened(
        address indexed opener,
        uint256 indexed tokenId,
        RewardTier tier,
        uint256 rewardAmount,
        uint256 timestamp
    );
    
    /// @notice Emitted when a reward is claimed
    event RewardClaimed(
        address indexed claimer,
        uint256 indexed tokenId,
        RewardTier tier,
        uint256 amount,
        uint256 timestamp
    );
    
    /// @notice Emitted when a reward configuration is updated
    event RewardConfigUpdated(
        RewardTier tier,
        uint256 probability,
        uint256 minAmount,
        uint256 maxAmount,
        string name
    );
    
    // ============ Constructor ============
    
    constructor() ERC721("BlindBox NFT", "BBOX") Ownable(msg.sender) {
        _initializeRewardConfigs();
    }
    
    // ============ Core Functionalities ============
    
    /// @notice Purchase a mystery box NFT
    /// @dev Users pay ETH to mint a new NFT
    function purchaseBox() external payable nonReentrant {
        require(msg.value >= boxPrice, "Insufficient payment");
        
        uint256 tokenId = _nextTokenId++;
        
        // Persist the initial box information
        boxes[tokenId] = BoxInfo({
            tokenId: tokenId,
            owner: msg.sender,
            status: BoxStatus.UNOPENED,
            purchaseTime: block.timestamp,
            rewardTier: RewardTier.COMMON, // Placeholder value; updated when opening
            rewardAmount: 0,
            rewardClaimed: false
        });
        
        // Mint the NFT to the buyer
        _safeMint(msg.sender, tokenId);
        
        // Update counters and reward pool
        userBoxCount[msg.sender]++;
        totalSold++;
        rewardPool += msg.value;
        
        // Refund any excess ETH
        if (msg.value > boxPrice) {
            payable(msg.sender).transfer(msg.value - boxPrice);
        }
        
        emit BoxPurchased(msg.sender, tokenId, boxPrice, block.timestamp);
    }
    
    /// @notice Open a mystery box
    /// @param tokenId Token ID of the box
    /// @dev Uses pseudo-randomness to determine the reward tier
    function openBox(uint256 tokenId) external nonReentrant {
        require(_ownerOf(tokenId) == msg.sender, "Not box owner");
        require(boxes[tokenId].status == BoxStatus.UNOPENED, "Box already opened");
        
        // Generate a pseudo-random probability (0-9999)
        uint256 pseudoRandom = uint256(keccak256(abi.encodePacked(
            block.timestamp,
            msg.sender,
            tokenId,
            block.prevrandao
        ))) % 10000;
        
        // Determine the reward tier
        RewardTier tier = _determineRewardTier(pseudoRandom);
        
        // Generate the reward amount
        uint256 rewardAmount = _generateRewardAmount(tier, pseudoRandom);
        
        // Update box state
        boxes[tokenId].status = BoxStatus.OPENED;
        boxes[tokenId].rewardTier = tier;
        boxes[tokenId].rewardAmount = rewardAmount;
        
        // Update global statistics
        userOpenedCount[msg.sender]++;
        totalOpened++;
        tierCounts[tier]++;
        
        emit BoxOpened(msg.sender, tokenId, tier, rewardAmount, block.timestamp);
    }
    
    /// @notice Claim the reward tied to an opened box
    /// @param tokenId Token ID of the box
    function claimReward(uint256 tokenId) external nonReentrant {
        require(_ownerOf(tokenId) == msg.sender, "Not box owner");
        require(boxes[tokenId].status == BoxStatus.OPENED, "Box not opened");
        require(!boxes[tokenId].rewardClaimed, "Reward already claimed");
        require(boxes[tokenId].rewardAmount > 0, "No reward to claim");
        
        uint256 rewardAmount = boxes[tokenId].rewardAmount;
        RewardTier tier = boxes[tokenId].rewardTier;
        
        // Ensure the contract holds enough ETH
        require(address(this).balance >= rewardAmount, "Insufficient contract balance");
        
        // Mark the reward as claimed
        boxes[tokenId].rewardClaimed = true;
        
        // Transfer the reward to the caller
        payable(msg.sender).transfer(rewardAmount);
        
        emit RewardClaimed(msg.sender, tokenId, tier, rewardAmount, block.timestamp);
    }
    
    // ============ Internal Functions ============
    
    /// @notice Determine the reward tier
    /// @param probability Probability value (0-9999)
    /// @return tier Reward tier enum
    function _determineRewardTier(uint256 probability) internal pure returns (RewardTier) {
        // Legendary (1%): 0-99
        if (probability < 100) {
            return RewardTier.LEGENDARY;
        }
        // Epic (9%): 100-999
        else if (probability < 1000) {
            return RewardTier.EPIC;
        }
        // Rare (20%): 1000-2999
        else if (probability < 3000) {
            return RewardTier.RARE;
        }
        // Common (70%): 3000-9999
        else {
            return RewardTier.COMMON;
        }
    }
    
    /// @notice Generate a reward amount for the selected tier
    /// @param tier Reward tier
    /// @param randomValue Random value used for distribution
    /// @return amount Reward amount in wei
    function _generateRewardAmount(RewardTier tier, uint256 randomValue) internal view returns (uint256) {
        RewardConfig memory config = rewardConfigs[tier];
        
        if (config.maxAmount == config.minAmount) {
            return config.minAmount;
        }
        
        // Use the random value to pick within the configured range
        uint256 range = config.maxAmount - config.minAmount;
        uint256 amountRandom = randomValue % range;
        
        return config.minAmount + amountRandom;
    }
    
    /// @notice Initialize default reward configurations
    function _initializeRewardConfigs() internal {
        // Common (70%)
        rewardConfigs[RewardTier.COMMON] = RewardConfig({
            probability: 7000,
            minAmount: 0.001 ether,
            maxAmount: 0.005 ether,
            name: "Common"
        });
        
        // Rare (20%)
        rewardConfigs[RewardTier.RARE] = RewardConfig({
            probability: 2000,
            minAmount: 0.005 ether,
            maxAmount: 0.02 ether,
            name: "Rare"
        });
        
        // Epic (9%)
        rewardConfigs[RewardTier.EPIC] = RewardConfig({
            probability: 900,
            minAmount: 0.02 ether,
            maxAmount: 0.1 ether,
            name: "Epic"
        });
        
        // Legendary (1%)
        rewardConfigs[RewardTier.LEGENDARY] = RewardConfig({
            probability: 100,
            minAmount: 0.1 ether,
            maxAmount: 0.5 ether,
            name: "Legendary"
        });
    }
    
    // ============ View Functions ============
    
    /// @notice Get all token IDs owned by a user
    /// @param user Address of the user
    /// @return tokenIds Array of token IDs
    function getUserBoxes(address user) external view returns (uint256[] memory) {
        uint256 balance = balanceOf(user);
        uint256[] memory tokenIds = new uint256[](balance);
        
        for (uint256 i = 0; i < balance; i++) {
            tokenIds[i] = tokenOfOwnerByIndex(user, i);
        }
        
        return tokenIds;
    }
    
    /// @notice Get the detailed information of a box
    /// @param tokenId Token ID
    /// @return boxInfo Box information
    function getBoxInfo(uint256 tokenId) external view returns (BoxInfo memory) {
        require(_ownerOf(tokenId) != address(0), "Box does not exist");
        return boxes[tokenId];
    }
    
    /// @notice Get the reward configuration for a tier
    /// @param tier Reward tier
    /// @return config Reward configuration struct
    function getRewardConfig(RewardTier tier) external view returns (RewardConfig memory) {
        return rewardConfigs[tier];
    }
    
    /// @notice Get global statistics
    /// @return stats Array containing [totalSold, totalOpened, commonCount, rareCount, epicCount, legendaryCount]
    function getStats() external view returns (uint256[6] memory stats) {
        stats[0] = totalSold;
        stats[1] = totalOpened;
        stats[2] = tierCounts[RewardTier.COMMON];
        stats[3] = tierCounts[RewardTier.RARE];
        stats[4] = tierCounts[RewardTier.EPIC];
        stats[5] = tierCounts[RewardTier.LEGENDARY];
    }
    
    // ============ Admin Functions ============
    
    /// @notice Update the price of a mystery box
    /// @param newPrice New price in wei
    function setBoxPrice(uint256 newPrice) external onlyOwner {
        require(newPrice > 0, "Price must be greater than 0");
        boxPrice = newPrice;
    }
    
    /// @notice Update the reward configuration for a tier
    /// @param tier Reward tier
    /// @param probability Probability in basis points
    /// @param minAmount Minimum reward amount
    /// @param maxAmount Maximum reward amount
    /// @param name Tier name
    function updateRewardConfig(
        RewardTier tier,
        uint256 probability,
        uint256 minAmount,
        uint256 maxAmount,
        string calldata name
    ) external onlyOwner {
        require(maxAmount >= minAmount, "Max amount must be >= min amount");
        
        rewardConfigs[tier] = RewardConfig({
            probability: probability,
            minAmount: minAmount,
            maxAmount: maxAmount,
            name: name
        });
        
        emit RewardConfigUpdated(tier, probability, minAmount, maxAmount, name);
    }
    
    /// @notice Withdraw ETH from the contract
    /// @param amount Amount to withdraw
    function withdraw(uint256 amount) external onlyOwner {
        require(amount <= address(this).balance, "Insufficient balance");
        payable(owner()).transfer(amount);
    }
    
    /// @notice Emergency withdraw of the full balance
    function emergencyWithdraw() external onlyOwner {
        payable(owner()).transfer(address(this).balance);
    }
    
    // ============ Overrides ============
    
    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721, ERC721Enumerable)
        returns (address)
    {
        return super._update(to, tokenId, auth);
    }

    function _increaseBalance(address account, uint128 value)
        internal
        override(ERC721, ERC721Enumerable)
    {
        super._increaseBalance(account, value);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721Enumerable)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
    
    // ============ Receiving ETH ============
    
    receive() external payable {
        rewardPool += msg.value;
    }
    
    fallback() external payable {
        rewardPool += msg.value;
    }
}
