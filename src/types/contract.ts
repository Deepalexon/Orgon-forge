import { TokenType as PrismaTokenType } from '@prisma/client';

export type ContractType = PrismaTokenType;

export type TokenStatus = 'pending' | 'created' | 'cancelled';

export interface Orc20Features {
  mintable: boolean;
  withList: boolean;
  listType: 'blacklist' | 'whitelist' | null;
}

export interface ContractParams {
  name: string;
  symbol: string;
  decimals: number;
  initialSupply: string;
  url: string;
  contractType: ContractType;
}

export interface Contract extends ContractParams {
  id: string;
  sourceCode: string;
  bytecode?: string;
  abi: string;
  issuer: string;
  createdAt: Date;
  updatedAt: Date;
  isDeployed: boolean;
  status: TokenStatus;
  deployedTx?: string;
  network: string;
}

export interface CreateContractRequest {
  contractType: ContractType;
  params: ContractParams;
  sourceCode: string;
  abi: string;
  bytecode?: string;
  issuer: string;
}

export interface ContractResponse {
  success: boolean;
  contract?: Contract;
  error?: string;
}
