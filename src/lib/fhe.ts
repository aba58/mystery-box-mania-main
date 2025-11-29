/**
 * FHE SDK initialization helpers
 * Based on FHEVM 0.9 and Relayer SDK 0.3.0-5
 */
import {
  createInstance,
  initSDK,
  type FheInstance
} from '@zama-fhe/relayer-sdk/web';
import { getAddress } from 'ethers';

// Sepolia testnet configuration
const SepoliaConfig = {
  chainId: 11155111,
  gatewayUrl: 'https://gateway.sepolia.zama.ai',
  kmsVerifierAddress: '0x208De73316E44722e16f6dDFF40881A3e4F86104',
  aclAddress: '0xc9990FEfE0c27D31D0C2aa36196b085c0c4d456c',
};

let fheInstance: FheInstance | null = null;
let initPromise: Promise<FheInstance> | null = null;
let isInitialized = false;

/**
 * Initialize the FHE SDK lazily to avoid blocking page load
 */
export async function initializeFHE(): Promise<FheInstance> {
  if (fheInstance) return fheInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      // Initialize the WASM module if needed
      if (!isInitialized) {
        await initSDK();
        isInitialized = true;
      }

      // Create an FHE instance for Sepolia
      fheInstance = await createInstance(SepoliaConfig);
      return fheInstance;
    } catch (error) {
      initPromise = null;
      throw error;
    }
  })();

  return initPromise;
}

/**
 * Encrypt a single numeric value
 */
export async function encryptValue(
  value: number | bigint,
  type: 'uint8' | 'uint16' | 'uint32' | 'uint64',
  contractAddress: string,
  userAddress: string
): Promise<{ handle: string; proof: string }> {
  const fhe = await initializeFHE();
  
  // Addresses must be in checksum format
  const contractAddr = getAddress(contractAddress) as `0x${string}`;
  
  // Create the encrypted input payload
  const input = fhe.createEncryptedInput(contractAddr, userAddress);
  
  // Add the value based on its declared type
  switch(type) {
    case 'uint8':  input.add8(Number(value)); break;
    case 'uint16': input.add16(Number(value)); break;
    case 'uint32': input.add32(Number(value)); break;
    case 'uint64': input.add64(BigInt(value)); break;
  }
  
  // Encrypt and produce handles plus the proof
  const { handles, inputProof } = await input.encrypt();
  
  // Convert outputs into hex strings
  return {
    handle: `0x${handles[0].toString(16).padStart(64, '0')}`,
    proof: `0x${inputProof.toString(16)}`
  };
}

/**
 * Encrypt multiple values in one batch
 */
export async function encryptBatch(
  contractAddress: string,
  userAddress: string,
  values: Array<{ value: number | bigint; type: 'uint8' | 'uint16' | 'uint32' | 'uint64' }>
): Promise<{ handles: string[]; inputProof: string }> {
  const fhe = await initializeFHE();
  const contractAddr = getAddress(contractAddress) as `0x${string}`;
  
  const input = fhe.createEncryptedInput(contractAddr, userAddress);
  
  // Add each value in order based on its type
  for (const { value, type } of values) {
    switch(type) {
      case 'uint8':  input.add8(Number(value)); break;
      case 'uint16': input.add16(Number(value)); break;
      case 'uint32': input.add32(Number(value)); break;
      case 'uint64': input.add64(BigInt(value)); break;
    }
  }
  
  const { handles, inputProof } = await input.encrypt();
  
  return {
    handles: handles.map(h => `0x${h.toString(16).padStart(64, '0')}`),
    inputProof: `0x${inputProof.toString(16)}`
  };
}


