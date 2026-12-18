export type ChainId = "solana" | "ethereum" | "base" | "bnb";
export type VenueId = "pumpfun" | "pumpswap" | "raydium" | "uniswap" | "aerodrome" | "pancakeswap";
export type DataMode = "demo" | "live-readonly";

export interface MarketSnapshot {
  chain: ChainId;
  venue: VenueId;
  pair: string;
  priceUsd: number;
  volume24hUsd: number;
  liquidityUsd: number;
  observedAt: string;
  dataMode: DataMode;
}

export interface MarketDataProvider {
  readonly id: string;
  readonly mode: DataMode;
  getMarkets(): Promise<MarketSnapshot[]>;
}

export interface Quote {
  side: "bid" | "ask";
  price: number;
  sizeUsd: number;
  simulated: true;
}

export interface StrategyConfig {
  spreadBps: number;
  orderSizeUsd: number;
  maxInventoryUsd: number;
  targetInventoryUsd: number;
  feeBps: number;
  slippageBps: number;
}

export interface RiskAssessment {
  allowed: boolean;
  reasons: string[];
  inventoryUtilization: number;
}

export const DEFAULT_STRATEGY: StrategyConfig = {
  spreadBps: 35,
  orderSizeUsd: 25,
  maxInventoryUsd: 500,
  targetInventoryUsd: 250,
  feeBps: 30,
  slippageBps: 20
};