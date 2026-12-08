
import {
  BrowserProvider,
  Contract,
  getAddress,
  isAddress,
  keccak256,
  toUtf8Bytes
} from 'ethers';
import CertificateABI from '../../../../../blockchain/contracts/CertificateVerification.json';

export const SEPOLIA_CHAIN_ID = 11155111n;

export type CertificateDetails = {
  isValid: boolean;
  student: string;
  issuer: string;
  issuedAt: bigint;
  metadataURI: string;
};

export type WalletConnection = {
  account: string;
  provider: BrowserProvider;
  contract: Contract;
};

function getContractAddress(): string {
  const address = import.meta.env.VITE_CONTRACT_ADDRESS;
  if (!address) {
    throw new Error('VITE_CONTRACT_ADDRESS is missing from frontend/.env');
  }
  if (!isAddress(address)) {
    throw new Error('VITE_CONTRACT_ADDRESS is not a valid Ethereum address');
  }
  return getAddress(address);
}

function getConfiguredChainId(): bigint {
  const configured = import.meta.env.VITE_CHAIN_ID;
  if (!configured) {
    throw new Error('VITE_CHAIN_ID is missing from frontend/.env');
  }
  const chainId = BigInt(configured);
  if (chainId !== SEPOLIA_CHAIN_ID) {
    throw new Error('VITE_CHAIN_ID must be 11155111 for Sepolia');
  }
  return chainId;
}

export function formatContractError(error: unknown): string {
  if (typeof error !== 'object' || error === null) {
    return 'An unknown blockchain error occurred';
  }

  const providerError = error as {
    reason?: string;
    shortMessage?: string;
    message?: string;
    code?: number | string;
  };

  if (providerError.code === 'ACTION_REJECTED') {
    return 'Transaction rejected in MetaMask';
  }
  if (providerError.reason) return providerError.reason;
  if (providerError.shortMessage) return providerError.shortMessage;
  if (providerError.message) return providerError.message;
  return 'An unknown blockchain error occurred';
}

export async function connectWallet(): Promise<WalletConnection> {
  if (!window.ethereum) {
    throw new Error('MetaMask is not installed');
  }

  getConfiguredChainId();
  const provider = new BrowserProvider(window.ethereum);
  const accounts = (await provider.send('eth_requestAccounts', [])) as string[];
  if (!accounts.length) {
    throw new Error('No MetaMask account is connected');
  }

  const network = await provider.getNetwork();
  if (network.chainId !== SEPOLIA_CHAIN_ID) {
    throw new Error('Please switch MetaMask to Ethereum Sepolia (chain ID 11155111)');
  }

  const signer = await provider.getSigner();
  const contract = new Contract(getContractAddress(), CertificateABI, signer);

  return {
    account: getAddress(accounts[0]),
    provider,
    contract
  };
}

export async function getReadOnlyContract(): Promise<Contract> {
  if (!window.ethereum) {
    throw new Error('MetaMask is not installed');
  }
  getConfiguredChainId();
  const provider = new BrowserProvider(window.ethereum);
  const network = await provider.getNetwork();
  if (network.chainId !== SEPOLIA_CHAIN_ID) {
    throw new Error('Please switch MetaMask to Ethereum Sepolia (chain ID 11155111)');
  }
  return new Contract(getContractAddress(), CertificateABI, provider);
}

export async function isContractOwner(
  contract: Contract,
  account: string
): Promise<boolean> {
  const owner = (await contract.owner()) as string;
  return getAddress(owner) === getAddress(account);
}

export function generateCertificateId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return keccak256(toUtf8Bytes(`certificate:${randomPart}`));
}

export async function issueCertificate(
  contract: Contract,
  certificateId: string,
  studentAddress: string,
  metadataURI: string
) {
  if (!certificateId || !/^0x[a-fA-F0-9]{64}$/.test(certificateId)) {
    throw new Error('Certificate ID must be a bytes32-compatible hex value');
  }
  if (!isAddress(studentAddress)) {
    throw new Error('Enter a valid student wallet address');
  }
  if (!metadataURI.trim()) {
    throw new Error('Metadata URI is required');
  }

  const transaction = await contract.issueCertificate(
    certificateId,
    getAddress(studentAddress),
    metadataURI.trim()
  );
  await transaction.wait();
  return transaction.hash as string;
}

export async function verifyCertificate(
  contract: Contract,
  certificateId: string
): Promise<CertificateDetails> {
  if (!/^0x[a-fA-F0-9]{64}$/.test(certificateId)) {
    throw new Error('Certificate ID must be a bytes32-compatible hex value');
  }

  const result = await contract.verifyCertificate(certificateId);
  return {
    isValid: Boolean(result[0]),
    student: String(result[1]),
    issuer: String(result[2]),
    issuedAt: BigInt(result[3]),
    metadataURI: String(result[4])
  };
}

export async function revokeCertificate(
  contract: Contract,
  certificateId: string
) {
  if (!/^0x[a-fA-F0-9]{64}$/.test(certificateId)) {
    throw new Error('Certificate ID must be a bytes32-compatible hex value');
  }

  const transaction = await contract.revokeCertificate(certificateId);
  await transaction.wait();
  return transaction.hash as string;
}
