/**
 * Contract configuration
 * Resolve addresses and URLs from environment variables
 */

// Resolve contract address from environment variables
export const CONTRACT_ADDRESS = 
  import.meta.env.VITE_CONTRACT_ADDRESS || 
  "0x0000000000000000000000000000000000000000";

/**
 * Validate a contract address
 */
export function isValidContractAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Retrieve the contract address (with validation)
 */
export function getContractAddress(): string {
  const address = CONTRACT_ADDRESS;
  
  if (!isValidContractAddress(address)) {
    console.warn(
      "⚠️ Contract address missing or invalid. Please set VITE_CONTRACT_ADDRESS in .env"
    );
    return "0x0000000000000000000000000000000000000000";
  }
  
  return address;
}

/**
 * Resolve read-only RPC URL
 */
export function getRpcUrl(): string {
  return (
    import.meta.env.VITE_SEPOLIA_RPC_URL ||
    "https://ethereum-sepolia-rpc.publicnode.com"
  );
}

