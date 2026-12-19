import type { ChainId } from "../../domain/market";

export type NativeBalance = {
  chain: ChainId;
  address: string;
  amount: string;
  symbol: string;
  observedAt: string;
};

export type TokenBalance = {
  chain: ChainId;
  owner: string;
  tokenAddress: string;
  rawAmount: string;
  decimals: number;
  observedAt: string;
};

export type NetworkFeeQuote = {
  chain: ChainId;
  estimatedFee: string;
  unit: string;
  observedAt: string;
};

/**
 * Read-only boundary for future chain integrations.
 * Intentionally has no signer, private-key, transaction-build, or broadcast method.
 */
export interface ReadOnlyChainProvider {
  readonly chain: ChainId;
  getNativeBalance(address: string, signal?: AbortSignal): Promise<NativeBalance>;
  getTokenBalance(owner: string, tokenAddress: string, signal?: AbortSignal): Promise<TokenBalance>;
  estimateNetworkFee(signal?: AbortSignal): Promise<NetworkFeeQuote>;
}
