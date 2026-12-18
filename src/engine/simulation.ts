import type { Quote, StrategyConfig } from "../domain/market";
import { assessRisk } from "./risk";

export interface SimulationInput {
  midPrice: number;
  inventoryUsd: number;
  config: StrategyConfig;
}

export interface SimulationResult {
  quotes: Quote[];
  riskAllowed: boolean;
  riskReasons: string[];
  estimatedRoundTripCostBps: number;
  simulated: true;
}

export function buildSimulatedQuotes(input: SimulationInput): SimulationResult {
  const { midPrice, inventoryUsd, config } = input;
  if (!Number.isFinite(midPrice) || midPrice <= 0) {
    throw new Error("Le prix médian doit être un nombre positif.");
  }
  const halfSpread = config.spreadBps / 20_000;
  const bidRisk = assessRisk(config, inventoryUsd, config.orderSizeUsd);
  const askRisk = assessRisk(config, inventoryUsd, config.orderSizeUsd);
  const quotes: Quote[] = [];
  if (bidRisk.allowed) {
    quotes.push({ side: "bid", price: midPrice * (1 - halfSpread), sizeUsd: config.orderSizeUsd, simulated: true });
  }
  if (askRisk.allowed) {
    quotes.push({ side: "ask", price: midPrice * (1 + halfSpread), sizeUsd: config.orderSizeUsd, simulated: true });
  }
  return {
    quotes,
    riskAllowed: quotes.length > 0,
    riskReasons: [...new Set([...bidRisk.reasons, ...askRisk.reasons])],
    estimatedRoundTripCostBps: config.feeBps * 2 + config.slippageBps * 2,
    simulated: true
  };
}