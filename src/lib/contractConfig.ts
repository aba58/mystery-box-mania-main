/**
 * Contract configuration helpers sourced from environment variables
 */

// Resolve the contract address from environment variables
export const CONTRACT_ADDRESS = 
  import.meta.env.VITE_CONTRACT_ADDRESS || 
  "0x0000000000000000000000000000000000000000";

/**
 * Validate that a contract address uses the correct hex format
 */
export function isValidContractAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Get a validated contract address or return the null placeholder
 */
export function getContractAddress(): string {
  const address = CONTRACT_ADDRESS;
  
  if (!isValidContractAddress(address)) {
    console.warn(
      "⚠️ Contract address is missing or invalid. Please set VITE_CONTRACT_ADDRESS in your .env file."
    );
    return "0x0000000000000000000000000000000000000000";
  }
  
  return address;
}

/**
 * Get the read-only RPC URL for Sepolia
 */
export function getRpcUrl(): string {
  return (
    import.meta.env.VITE_SEPOLIA_RPC_URL ||
    "https://ethereum-sepolia-rpc.publicnode.com"
  );
}

