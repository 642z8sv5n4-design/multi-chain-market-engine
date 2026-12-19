export type VirtualWallet = {
  id: string;
  label: string;
  cash: number;
  tokenQuantity: number;
  averageEntryPrice: number;
  realizedPnl: number;
  feesPaid: number;
  buyCount: number;
  sellCount: number;
};

export type VirtualFill = {
  id: string;
  walletId: string;
  side: "buy" | "sell";
  amount: number;
  price: number;
  fee: number;
  slippageCost: number;
  timestamp: string;
};

export type VirtualPortfolioSummary = {
  cash: number;
  tokenQuantity: number;
  marketValue: number;
  equity: number;
  realizedPnl: number;
  unrealizedPnl: number;
  totalFees: number;
  totalVolume: number;
  buyCount: number;
  sellCount: number;
};

export function createVirtualWallets(count: number, totalCapital: number): VirtualWallet[] {
  const safeCount = Math.max(1, Math.min(100, Math.floor(count)));
  const safeCapital = Math.max(0, Number.isFinite(totalCapital) ? totalCapital : 0);
  const perWallet = safeCapital / safeCount;
  return Array.from({ length: safeCount }, (_, index) => ({
    id: `virtual-wallet-${index + 1}`,
    label: `Wallet virtuel ${index + 1}`,
    cash: perWallet,
    tokenQuantity: 0,
    averageEntryPrice: 0,
    realizedPnl: 0,
    feesPaid: 0,
    buyCount: 0,
    sellCount: 0
  }));
}

export function summarizeVirtualWallets(wallets: VirtualWallet[], markPrice: number): VirtualPortfolioSummary {
  const price = Math.max(0, Number.isFinite(markPrice) ? markPrice : 0);
  const cash = wallets.reduce((sum, wallet) => sum + wallet.cash, 0);
  const tokenQuantity = wallets.reduce((sum, wallet) => sum + wallet.tokenQuantity, 0);
  const marketValue = tokenQuantity * price;
  const realizedPnl = wallets.reduce((sum, wallet) => sum + wallet.realizedPnl, 0);
  const unrealizedPnl = wallets.reduce((sum, wallet) => sum + wallet.tokenQuantity * (price - wallet.averageEntryPrice), 0);
  return {
    cash,
    tokenQuantity,
    marketValue,
    equity: cash + marketValue,
    realizedPnl,
    unrealizedPnl,
    totalFees: wallets.reduce((sum, wallet) => sum + wallet.feesPaid, 0),
    totalVolume: 0,
    buyCount: wallets.reduce((sum, wallet) => sum + wallet.buyCount, 0),
    sellCount: wallets.reduce((sum, wallet) => sum + wallet.sellCount, 0)
  };
}
