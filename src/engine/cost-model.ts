export type CostEstimateInput = {
  notional: number;
  feeBps: number;
  slippageBps: number;
  networkFee: number;
  priorityFee?: number;
};

export type CostEstimate = {
  venueFee: number;
  estimatedSlippage: number;
  networkFee: number;
  priorityFee: number;
  totalEstimatedCost: number;
  costAsPercentOfOrder: number;
};

export function estimateTransactionCost(input: CostEstimateInput): CostEstimate {
  const notional = Math.max(0, Number.isFinite(input.notional) ? input.notional : 0);
  const feeBps = Math.max(0, Number.isFinite(input.feeBps) ? input.feeBps : 0);
  const slippageBps = Math.max(0, Number.isFinite(input.slippageBps) ? input.slippageBps : 0);
  const networkFee = Math.max(0, Number.isFinite(input.networkFee) ? input.networkFee : 0);
  const priorityFee = Math.max(0, Number.isFinite(input.priorityFee) ? input.priorityFee ?? 0 : 0);
  const venueFee = notional * feeBps / 10_000;
  const estimatedSlippage = notional * slippageBps / 10_000;
  const totalEstimatedCost = venueFee + estimatedSlippage + networkFee + priorityFee;
  return {
    venueFee,
    estimatedSlippage,
    networkFee,
    priorityFee,
    totalEstimatedCost,
    costAsPercentOfOrder: notional > 0 ? totalEstimatedCost / notional * 100 : 0
  };
}
