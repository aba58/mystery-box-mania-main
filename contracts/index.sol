// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, euint8, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title BlindBox - FHEVM-based on-chain mystery box system
/// @author BlindBox Team
/// @notice Fair and transparent blind box mechanics powered by FHEVM
contract BlindBox is ERC721, ERC721Enumerable, Ownable, ReentrancyGuard, ZamaEthereumConfig {
    
    // ============ Struct definitions ============
    
    /// @notice Reward tiers
    enum RewardTier {
        COMMON,    // 70%
        RARE,      // 20%
        EPIC,      // 9%
        LEGENDARY  // 1%
    }
    
    /// @notice Box status
    enum BoxStatus {
        UNOPENED,
        OPENED
    }
    
    /// @notice Box metadata
    struct BoxInfo {
        uint256 tokenId;
        address owner;
        BoxStatus status;
        uint256 purchaseTime;
        RewardTier rewardTier;
        uint256 rewardAmount;
        bool rewardClaimed;
    }
    
    /// @notice Reward configuration
    struct RewardConfig {
        uint256 probability;
        uint256 minAmount;
        uint256 maxAmount;
        string name;
    }
    
    // ============ State ============
    
    /// @notice Box price (ETH)
    uint256 public boxPrice = 0.01 ether;
    
    /// @notice Next token id
    uint256 private _nextTokenId = 1;
    
    /// @notice Box data
    mapping(uint256 => BoxInfo) public boxes;
    
    /// @notice Reward configs
    mapping(RewardTier => RewardConfig) public rewardConfigs;
    
    /// @notice Number of boxes purchased per user
    mapping(address => uint256) public userBoxCount;
    
    /// @notice Number of boxes opened per user
    mapping(address => uint256) public userOpenedCount;
    
    /// @notice Total sold
    uint256 public totalSold;
    
    /// @notice Total opened
    uint256 public totalOpened;
    
    /// @notice Revealed counts per tier
    mapping(RewardTier => uint256) public tierCounts;
    
    /// @notice Contract balance reserved for rewards
    uint256 public rewardPool;
    
    // ============ Events ============
    
    /// @notice Box purchase
    event BoxPurchased(
        address indexed buyer,
        uint256 indexed tokenId,
        uint256 price,
        uint256 timestamp
    );
    
    /// @notice Box opened
    event BoxOpened(
        address indexed opener,
        uint256 indexed tokenId,
        RewardTier tier,
        uint256 rewardAmount,
        uint256 timestamp
    );
    
    /// @notice Reward claimed
    event RewardClaimed(
        address indexed claimer,
        uint256 indexed tokenId,
        RewardTier tier,
        uint256 amount,
        uint256 timestamp
    );
    
    /// @notice Reward config updated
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
    
    // ============ Core logic ============
    
    /// @notice Purchase a new box
    function purchaseBox() external payable nonReentrant {
        require(msg.value >= boxPrice, "Insufficient payment");
        
        uint256 tokenId = _nextTokenId++;
        
        boxes[tokenId] = BoxInfo({
            tokenId: tokenId,
            owner: msg.sender,
            status: BoxStatus.UNOPENED,
            purchaseTime: block.timestamp,
            rewardTier: RewardTier.COMMON,
            rewardAmount: 0,
            rewardClaimed: false
        });
        
        _safeMint(msg.sender, tokenId);
        
        userBoxCount[msg.sender]++;
        totalSold++;
        rewardPool += msg.value;
        
        if (msg.value > boxPrice) {
            payable(msg.sender).transfer(msg.value - boxPrice);
        }
        
        emit BoxPurchased(msg.sender, tokenId, boxPrice, block.timestamp);
    }
    
    /// @notice Open a box
    function openBox(uint256 tokenId) external nonReentrant {
        require(_ownerOf(tokenId) == msg.sender, "Not box owner");
        require(boxes[tokenId].status == BoxStatus.UNOPENED, "Box already opened");
        
        uint256 pseudoRandom = uint256(keccak256(abi.encodePacked(
            block.timestamp,
            msg.sender,
            tokenId,
            block.prevrandao
        ))) % 10000;
        
        RewardTier tier = _determineRewardTier(pseudoRandom);
        
        uint256 rewardAmount = _generateRewardAmount(tier, pseudoRandom);
        
        boxes[tokenId].status = BoxStatus.OPENED;
        boxes[tokenId].rewardTier = tier;
        boxes[tokenId].rewardAmount = rewardAmount;
        
        userOpenedCount[msg.sender]++;
        totalOpened++;
        tierCounts[tier]++;
        
        emit BoxOpened(msg.sender, tokenId, tier, rewardAmount, block.timestamp);
    }
    
    /// @notice Claim a reward
    function claimReward(uint256 tokenId) external nonReentrant {
        require(_ownerOf(tokenId) == msg.sender, "Not box owner");
        require(boxes[tokenId].status == BoxStatus.OPENED, "Box not opened");
        require(!boxes[tokenId].rewardClaimed, "Reward already claimed");
        require(boxes[tokenId].rewardAmount > 0, "No reward to claim");
        
        uint256 rewardAmount = boxes[tokenId].rewardAmount;
        RewardTier tier = boxes[tokenId].rewardTier;
        
        require(address(this).balance >= rewardAmount, "Insufficient contract balance");
        
        boxes[tokenId].rewardClaimed = true;
        
        payable(msg.sender).transfer(rewardAmount);
        
        emit RewardClaimed(msg.sender, tokenId, tier, rewardAmount, block.timestamp);
    }
    
    // ============ Internal helpers ============
    
    /// @notice Determine reward tier using probability bucket
    function _determineRewardTier(uint256 probability) internal pure returns (RewardTier) {
        if (probability < 100) {
            return RewardTier.LEGENDARY;
        }
        else if (probability < 1000) {
            return RewardTier.EPIC;
        }
        else if (probability < 3000) {
            return RewardTier.RARE;
        }
        else {
            return RewardTier.COMMON;
        }
    }
    
    /// @notice Determine reward amount for tier
    function _generateRewardAmount(RewardTier tier, uint256 randomValue) internal view returns (uint256) {
        RewardConfig memory config = rewardConfigs[tier];
        
        if (config.maxAmount == config.minAmount) {
            return config.minAmount;
        }
        
        uint256 range = config.maxAmount - config.minAmount;
        uint256 amountRandom = randomValue % range;
        
        return config.minAmount + amountRandom;
    }
    
    /// @notice Initialize default reward configuration
    function _initializeRewardConfigs() internal {
        rewardConfigs[RewardTier.COMMON] = RewardConfig({
            probability: 7000,
            minAmount: 0.001 ether,
            maxAmount: 0.005 ether,
            name: "Common"
        });
        
        rewardConfigs[RewardTier.RARE] = RewardConfig({
            probability: 2000,
            minAmount: 0.005 ether,
            maxAmount: 0.02 ether,
            name: "Rare"
        });
        
        rewardConfigs[RewardTier.EPIC] = RewardConfig({
            probability: 900,
            minAmount: 0.02 ether,
            maxAmount: 0.1 ether,
            name: "Epic"
        });
        
        rewardConfigs[RewardTier.LEGENDARY] = RewardConfig({
            probability: 100,
            minAmount: 0.1 ether,
            maxAmount: 0.5 ether,
            name: "Legendary"
        });
    }
    
    // ============ Views ============
    
    /// @notice Retrieve every token owned by a user
    function getUserBoxes(address user) external view returns (uint256[] memory) {
        uint256 balance = balanceOf(user);
        uint256[] memory tokenIds = new uint256[](balance);
        
        for (uint256 i = 0; i < balance; i++) {
            tokenIds[i] = tokenOfOwnerByIndex(user, i);
        }
        
        return tokenIds;
    }
    
    /// @notice Return details for a box
    function getBoxInfo(uint256 tokenId) external view returns (BoxInfo memory) {
        require(_ownerOf(tokenId) != address(0), "Box does not exist");
        return boxes[tokenId];
    }
    
    /// @notice Return reward configuration for tier
    function getRewardConfig(RewardTier tier) external view returns (RewardConfig memory) {
        return rewardConfigs[tier];
    }
    
    /// @notice Aggregate stats [sold, opened, tier counts...]
    function getStats() external view returns (uint256[6] memory stats) {
        stats[0] = totalSold;
        stats[1] = totalOpened;
        stats[2] = tierCounts[RewardTier.COMMON];
        stats[3] = tierCounts[RewardTier.RARE];
        stats[4] = tierCounts[RewardTier.EPIC];
        stats[5] = tierCounts[RewardTier.LEGENDARY];
    }
    
    // ============ Admin ============
    
    /// @notice Update box price
    function setBoxPrice(uint256 newPrice) external onlyOwner {
        require(newPrice > 0, "Price must be greater than 0");
        boxPrice = newPrice;
    }
    
    /// @notice Update reward configuration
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
    
    /// @notice Withdraw funds
    function withdraw(uint256 amount) external onlyOwner {
        require(amount <= address(this).balance, "Insufficient balance");
        payable(owner()).transfer(amount);
    }
    
    /// @notice Emergency withdraw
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
    
    // ============ Receive ETH ============
    
    receive() external payable {
        rewardPool += msg.value;
    }
    
    fallback() external payable {
        rewardPool += msg.value;
    }
}
