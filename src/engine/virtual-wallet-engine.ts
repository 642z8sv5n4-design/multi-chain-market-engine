import type { VirtualFill, VirtualWallet } from "../domain/virtual-wallet";

export type VirtualOrderRequest = {
  id: string;
  walletId: string;
  side: "buy" | "sell";
  quoteAmount: number;
  referencePrice: number;
  feeBps: number;
  slippageBps: number;
  timestamp?: string;
};

export type VirtualOrderResult =
  | { status: "filled"; wallet: VirtualWallet; fill: VirtualFill }
  | { status: "rejected"; reason: string };

export function executeVirtualOrder(
  wallet: VirtualWallet,
  request: VirtualOrderRequest
): VirtualOrderResult {
  const { quoteAmount, referencePrice, feeBps, slippageBps } = request;
  if (!Number.isFinite(quoteAmount) || quoteAmount <= 0) return { status: "rejected", reason: "Montant invalide." };
  if (!Number.isFinite(referencePrice) || referencePrice <= 0) return { status: "rejected", reason: "Prix de référence invalide." };
  if (![feeBps, slippageBps].every(value => Number.isFinite(value) && value >= 0 && value <= 10_000)) {
    return { status: "rejected", reason: "Paramètres de frais ou slippage invalides." };
  }

  const feeRate = feeBps / 10_000;
  const slippageRate = slippageBps / 10_000;
  const executionPrice = request.side === "buy"
    ? referencePrice * (1 + slippageRate)
    : referencePrice * (1 - slippageRate);
  const fee = quoteAmount * feeRate;
  const slippageCost = quoteAmount * slippageRate;
  const next = { ...wallet, feesPaid: wallet.feesPaid + fee };
  const fill: VirtualFill = {
    id: request.id,
    walletId: wallet.id,
    side: request.side,
    amount: quoteAmount,
    price: executionPrice,
    fee,
    slippageCost,
    timestamp: request.timestamp ?? new Date().toISOString()
  };

  if (request.side === "buy") {
    const totalCost = quoteAmount + fee;
    if (totalCost > wallet.cash) return { status: "rejected", reason: "Solde virtuel insuffisant pour couvrir l'achat et les frais." };
    const quantity = quoteAmount / executionPrice;
    const nextQuantity = wallet.tokenQuantity + quantity;
    next.cash -= totalCost;
    next.averageEntryPrice = nextQuantity > 0
      ? ((wallet.tokenQuantity * wallet.averageEntryPrice) + (quantity * executionPrice)) / nextQuantity
      : 0;
    next.tokenQuantity = nextQuantity;
    next.buyCount += 1;
  } else {
    const quantity = quoteAmount / executionPrice;
    if (quantity > wallet.tokenQuantity) return { status: "rejected", reason: "Quantité de tokens virtuelle insuffisante." };
    const proceeds = quoteAmount - fee;
    next.cash += proceeds;
    next.tokenQuantity -= quantity;
    next.realizedPnl += (executionPrice - wallet.averageEntryPrice) * quantity - fee;
    next.sellCount += 1;
    if (next.tokenQuantity < 1e-12) {
      next.tokenQuantity = 0;
      next.averageEntryPrice = 0;
    }
  }

  return { status: "filled", wallet: next, fill };
}
