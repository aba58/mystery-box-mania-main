/**
 * Contract verification helpers
 * Provide quick diagnostics for contract connectivity
 */
import { BrowserProvider, Contract } from 'ethers';
import { getContractAddress, isValidContractAddress } from '@/lib/contractConfig';
import { getContract, BLIND_BOX_ABI } from '@/lib/contract';

/**
 * Check whether the configured contract is reachable
 */
export async function verifyContractConnection(): Promise<{
  success: boolean;
  message: string;
  contractAddress?: string;
}> {
  const contractAddress = getContractAddress();
  
  if (!isValidContractAddress(contractAddress)) {
    return {
      success: false,
      message: 'Contract address missing or invalid. Please set VITE_CONTRACT_ADDRESS in .env.',
    };
  }
  
  if (!window.ethereum) {
    return {
      success: false,
      message: 'MetaMask not detected. Please install the extension.',
    };
  }
  
  try {
    const provider = new BrowserProvider(window.ethereum);
    const contract = getContract(contractAddress, provider);
    
    const boxPrice = await contract.boxPrice();
    const totalSold = await contract.totalSold();
    
    return {
      success: true,
      message: `Connected successfully. Price: ${boxPrice.toString()} wei, sold: ${totalSold.toString()}`,
      contractAddress,
    };
  } catch (error: any) {
    return {
      success: false,
      message: `Contract connection failed: ${error.message || 'Please verify the contract address.'}`,
      contractAddress,
    };
  }
}

/**
 * Log contract diagnostics to the console (for debugging)
 */
export async function logContractInfo() {
  const contractAddress = getContractAddress();
  
  console.log('=== Contract configuration ===');
  console.log('Address:', contractAddress);
  console.log('Address valid:', isValidContractAddress(contractAddress));
  
  if (window.ethereum) {
    try {
      const provider = new BrowserProvider(window.ethereum);
      const contract = getContract(contractAddress, provider);
      
      const [boxPrice, totalSold, totalOpened, rewardPool] = await Promise.all([
        contract.boxPrice(),
        contract.totalSold(),
        contract.totalOpened(),
        contract.rewardPool(),
      ]);
      
      console.log('=== Contract state ===');
      console.log('Box price:', boxPrice.toString(), 'wei');
      console.log('Total sold:', totalSold.toString());
      console.log('Total opened:', totalOpened.toString());
      console.log('Reward pool:', rewardPool.toString(), 'wei');
    } catch (error) {
      console.error('Failed to read contract information:', error);
    }
  }
}


