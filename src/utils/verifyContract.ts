/**
 * Contract verification utilities
 * Used to validate addresses and connectivity
 */
import { BrowserProvider, Contract } from 'ethers';
import { getContractAddress, isValidContractAddress } from '@/lib/contractConfig';
import { getContract, BLIND_BOX_ABI } from '@/lib/contract';

/**
 * Verify whether the configured contract is reachable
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
      message: 'Contract address is missing or invalid. Please set VITE_CONTRACT_ADDRESS in your .env file.',
    };
  }
  
  if (!window.ethereum) {
    return {
      success: false,
      message: 'MetaMask was not detected. Please install the MetaMask wallet extension.',
    };
  }
  
  try {
    const provider = new BrowserProvider(window.ethereum);
    const contract = getContract(contractAddress, provider);
    
    // Attempt to read basic contract info
    const boxPrice = await contract.boxPrice();
    const totalSold = await contract.totalSold();
    
    return {
      success: true,
      message: `Contract connection successful. Current price: ${boxPrice.toString()} wei, total sold: ${totalSold.toString()}`,
      contractAddress,
    };
  } catch (error: any) {
    return {
      success: false,
      message: `Contract connection failed: ${error.message || 'Please verify that the contract address is correct.'}`,
      contractAddress,
    };
  }
}

/**
 * Output contract info to the console for debugging
 */
export async function logContractInfo() {
  const contractAddress = getContractAddress();
  
  console.log('=== Contract configuration ===');
  console.log('Contract address:', contractAddress);
  console.log('Is valid address:', isValidContractAddress(contractAddress));
  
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


