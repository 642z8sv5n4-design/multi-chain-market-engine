import type { ChainId } from "../domain/market";

export type PaperSide = "buy" | "sell";

export interface PaperOrder {
  id: string;
  chain: ChainId;
  tokenAddress: string;
  side: PaperSide;
  amountUsd: number;
  referencePriceUsd: number;
  feeBps: number;
  slippageBps: number;
  createdAt: string;
}

export interface PaperPortfolio {
  cashUsd: number;
  tokenQuantity: number;
  averageEntryPriceUsd: number;
  realizedPnlUsd: number;
  feesPaidUsd: number;
  executedVolumeUsd: number;
  trades: number;
}

export interface PaperFill {
  order: PaperOrder;
  fillPriceUsd: number;
  tokenQuantity: number;
  feeUsd: number;
  portfolio: PaperPortfolio;
  status: "filled" | "rejected";
  reason?: string;
}

export const EMPTY_PAPER_PORTFOLIO: PaperPortfolio = {
  cashUsd: 1_000,
  tokenQuantity: 0,
  averageEntryPriceUsd: 0,
  realizedPnlUsd: 0,
  feesPaidUsd: 0,
  executedVolumeUsd: 0,
  trades: 0
};

/**
 * Paper execution only. This function never signs or broadcasts a blockchain
 * transaction. Slippage is modelled adversely on both sides.
 */
export function executePaperOrder(
  portfolio: PaperPortfolio,
  order: PaperOrder
): PaperFill {
  const reject = (reason: string): PaperFill => ({
    order,
    fillPriceUsd: 0,
    tokenQuantity: 0,
    feeUsd: 0,
    portfolio,
    status: "rejected",
    reason
  });

  if (!order.tokenAddress.trim()) return reject("Adresse du token manquante.");
  if (!Number.isFinite(order.amountUsd) || order.amountUsd <= 0) {
    return reject("Le montant doit être strictement positif.");
  }
  if (!Number.isFinite(order.referencePriceUsd) || order.referencePriceUsd <= 0) {
    return reject("Prix de référence invalide.");
  }
  if (order.feeBps < 0 || order.feeBps > 1_000 || order.slippageBps < 0 || order.slippageBps > 2_000) {
    return reject("Frais ou slippage hors limites.");
  }

  const slippage = order.slippageBps / 10_000;
  const feeRate = order.feeBps / 10_000;
  const fillPriceUsd = order.side === "buy"
    ? order.referencePriceUsd * (1 + slippage)
    : order.referencePriceUsd * (1 - slippage);
  if (fillPriceUsd <= 0) return reject("Prix d'exécution invalide.");

  const feeUsd = order.amountUsd * feeRate;
  const next = { ...portfolio };

  if (order.side === "buy") {
    const totalCost = order.amountUsd + feeUsd;
    if (totalCost > portfolio.cashUsd) return reject("Solde de simulation insuffisant.");
    const quantity = order.amountUsd / fillPriceUsd;
    const oldCostBasis = portfolio.tokenQuantity * portfolio.averageEntryPriceUsd;
    next.cashUsd -= totalCost;
    next.tokenQuantity += quantity;
    next.averageEntryPriceUsd = (oldCostBasis + order.amountUsd) / next.tokenQuantity;
    next.feesPaidUsd += feeUsd;
    next.executedVolumeUsd += order.amountUsd;
    next.trades += 1;
    return { order, fillPriceUsd, tokenQuantity: quantity, feeUsd, portfolio: next, status: "filled" };
  }

  const quantity = order.amountUsd / fillPriceUsd;
  if (quantity > portfolio.tokenQuantity) return reject("Quantité de tokens insuffisante pour vendre.");
  const proceeds = order.amountUsd - feeUsd;
  const costBasis = quantity * portfolio.averageEntryPriceUsd;
  next.cashUsd += proceeds;
  next.tokenQuantity -= quantity;
  next.realizedPnlUsd += proceeds - costBasis;
  next.feesPaidUsd += feeUsd;
  next.executedVolumeUsd += order.amountUsd;
  next.trades += 1;
  if (next.tokenQuantity < 1e-12) {
    next.tokenQuantity = 0;
    next.averageEntryPriceUsd = 0;
  }
  return { order, fillPriceUsd, tokenQuantity: quantity, feeUsd, portfolio: next, status: "filled" };
}

export function markToMarket(portfolio: PaperPortfolio, currentPriceUsd: number) {
  const marketValueUsd = portfolio.tokenQuantity * currentPriceUsd;
  const unrealizedPnlUsd = portfolio.tokenQuantity === 0
    ? 0
    : marketValueUsd - portfolio.tokenQuantity * portfolio.averageEntryPriceUsd;
  return {
    marketValueUsd,
    unrealizedPnlUsd,
    equityUsd: portfolio.cashUsd + marketValueUsd,
    totalPnlUsd: portfolio.realizedPnlUsd + unrealizedPnlUsd - portfolio.feesPaidUsd
  };
}
