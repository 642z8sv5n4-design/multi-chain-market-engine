import { estimateTransactionCost, type CostEstimate } from "./cost-model";

export type RouteQuote = {
  routeId: string;
  expectedOutput: number;
  venueFeeBps: number;
  slippageBps: number;
  networkFee: number;
  priorityFee?: number;
};

export type RouteSelection = {
  route: RouteQuote | null;
  estimate: CostEstimate | null;
  netOutput: number;
  reason: "best-net-output" | "cost-limit-exceeded" | "no-valid-route";
};

/**
 * Ranks already-fetched, independent DEX quotes by estimated net output.
 * This function never fetches quotes or submits transactions.
 */
export function chooseLowestCostRoute(
  notional: number,
  quotes: RouteQuote[],
  maxCostPercent: number
): RouteSelection {
  const valid = quotes
    .filter((quote) => Number.isFinite(quote.expectedOutput) && quote.expectedOutput > 0)
    .map((route) => {
      const estimate = estimateTransactionCost({
        notional,
        feeBps: route.venueFeeBps,
        slippageBps: route.slippageBps,
        networkFee: route.networkFee,
        priorityFee: route.priorityFee
      });
      return { route, estimate, netOutput: route.expectedOutput - estimate.totalEstimatedCost };
    })
    .sort((a, b) => b.netOutput - a.netOutput);

  const best = valid[0];
  if (!best) return { route: null, estimate: null, netOutput: 0, reason: "no-valid-route" };
  if (best.estimate.costAsPercentOfOrder > Math.max(0, maxCostPercent)) {
    return { route: null, estimate: best.estimate, netOutput: best.netOutput, reason: "cost-limit-exceeded" };
  }
  return { route: best.route, estimate: best.estimate, netOutput: best.netOutput, reason: "best-net-output" };
}

/** Skip tiny orders when fixed network costs consume too much of the notional. */
export function shouldSkipOrderForCosts(
  notional: number,
  fixedNetworkCost: number,
  maxCostPercent: number
): boolean {
  if (!Number.isFinite(notional) || notional <= 0) return true;
  const ratio = Math.max(0, fixedNetworkCost) / notional * 100;
  return ratio > Math.max(0, maxCostPercent);
}
