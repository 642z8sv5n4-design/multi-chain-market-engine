import type { RiskAssessment, StrategyConfig } from "../domain/market";

export function assessRisk(
  config: StrategyConfig,
  currentInventoryUsd: number,
  proposedOrderUsd: number
): RiskAssessment {
  const reasons: string[] = [];
  if (!Number.isFinite(currentInventoryUsd) || !Number.isFinite(proposedOrderUsd)) {
    reasons.push("Valeurs d'inventaire invalides.");
  }
  if (config.maxInventoryUsd <= 0) reasons.push("La limite d'inventaire doit être positive.");
  if (proposedOrderUsd <= 0) reasons.push("La taille d'ordre doit être positive.");
  if (Math.abs(currentInventoryUsd) + proposedOrderUsd > config.maxInventoryUsd) {
    reasons.push("La limite d'inventaire serait dépassée.");
  }
  if (config.spreadBps < 1 || config.spreadBps > 5_000) {
    reasons.push("Écart de cotation hors limites.");
  }
  const utilization = config.maxInventoryUsd > 0
    ? Math.min(1, Math.abs(currentInventoryUsd) / config.maxInventoryUsd)
    : 1;
  return { allowed: reasons.length === 0, reasons, inventoryUtilization: utilization };
}