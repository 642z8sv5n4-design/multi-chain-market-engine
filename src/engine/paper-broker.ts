import type { ChainId } from "../domain/market";
export type PaperSide = "buy" | "sell";
export interface PaperOrder { id:string; chain:ChainId; tokenAddress:string; side:PaperSide; amountUsd:number; referencePriceUsd:number; feeBps:number; slippageBps:number; createdAt:string; }
export interface PaperPortfolio { cashUsd:number; tokenQuantity:number; averageEntryPriceUsd:number; realizedPnlUsd:number; feesPaidUsd:number; executedVolumeUsd:number; trades:number; }
export interface PaperFill { order:PaperOrder; fillPriceUsd:number; tokenQuantity:number; feeUsd:number; portfolio:PaperPortfolio; status:"filled"|"rejected"; reason?:string; }
export const EMPTY_PAPER_PORTFOLIO:PaperPortfolio={cashUsd:1000,tokenQuantity:0,averageEntryPriceUsd:0,realizedPnlUsd:0,feesPaidUsd:0,executedVolumeUsd:0,trades:0};
/** Paper execution only. Never signs or broadcasts a blockchain transaction. */
export function executePaperOrder(portfolio:PaperPortfolio,order:PaperOrder):PaperFill {
 const reject=(reason:string):PaperFill=>({order,fillPriceUsd:0,tokenQuantity:0,feeUsd:0,portfolio,status:"rejected",reason});
 if(!order.tokenAddress.trim())return reject("Adresse du token manquante.");
 if(!Number.isFinite(order.amountUsd)||order.amountUsd<=0)return reject("Le montant doit être strictement positif.");
 if(!Number.isFinite(order.referencePriceUsd)||order.referencePriceUsd<=0)return reject("Prix de référence invalide.");
 if(order.feeBps<0||order.feeBps>1000||order.slippageBps<0||order.slippageBps>2000)return reject("Frais ou slippage hors limites.");
 const slip=order.slippageBps/10000,feeRate=order.feeBps/10000;
 const fillPriceUsd=order.side==="buy"?order.referencePriceUsd*(1+slip):order.referencePriceUsd*(1-slip);
 if(fillPriceUsd<=0)return reject("Prix d'exécution invalide.");
 const next={...portfolio};
 if(order.side==="buy"){
  const feeUsd=order.amountUsd*feeRate,totalCost=order.amountUsd+feeUsd;
  if(totalCost>portfolio.cashUsd)return reject("Solde de simulation insuffisant, frais compris.");
  const quantity=order.amountUsd/fillPriceUsd;
  const oldCostBasis=portfolio.tokenQuantity*portfolio.averageEntryPriceUsd;
  next.cashUsd-=totalCost;next.tokenQuantity+=quantity;
  next.averageEntryPriceUsd=(oldCostBasis+order.amountUsd)/next.tokenQuantity;
  next.feesPaidUsd+=feeUsd;next.executedVolumeUsd+=order.amountUsd;next.trades+=1;
  return {order,fillPriceUsd,tokenQuantity:quantity,feeUsd,portfolio:next,status:"filled"};
 }
 const quantity=Math.min(portfolio.tokenQuantity,order.amountUsd/order.referencePriceUsd);
 if(quantity<=0)return reject("Aucune position disponible à vendre.");
 const gross=quantity*fillPriceUsd,feeUsd=gross*feeRate,costBasis=quantity*portfolio.averageEntryPriceUsd;
 next.cashUsd+=gross-feeUsd;next.tokenQuantity-=quantity;next.realizedPnlUsd+=gross-costBasis;
 next.feesPaidUsd+=feeUsd;next.executedVolumeUsd+=gross;next.trades+=1;
 if(next.tokenQuantity<1e-12){next.tokenQuantity=0;next.averageEntryPriceUsd=0;}
 return {order,fillPriceUsd,tokenQuantity:quantity,feeUsd,portfolio:next,status:"filled"};
}
export function markToMarket(portfolio:PaperPortfolio,currentPriceUsd:number){
 const marketValueUsd=portfolio.tokenQuantity*currentPriceUsd;
 const unrealizedPnlUsd=portfolio.tokenQuantity===0?0:marketValueUsd-portfolio.tokenQuantity*portfolio.averageEntryPriceUsd;
 return {marketValueUsd,unrealizedPnlUsd,equityUsd:portfolio.cashUsd+marketValueUsd,totalPnlUsd:portfolio.realizedPnlUsd+unrealizedPnlUsd-portfolio.feesPaidUsd};
}