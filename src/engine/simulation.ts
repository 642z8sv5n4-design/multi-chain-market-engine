export type SimulationScenario = "uptrend" | "downtrend" | "volatile" | "stable" | "crash" | "surge";
export type StrategyDecision = { action:"buy"|"sell"|"hold"; reason:string };
export function nextSimulatedPrice(price:number,tick:number,scenario:SimulationScenario):number{
 const wave=Math.sin(tick*1.37)*0.0012+Math.sin(tick*0.47)*0.0007;let change=wave;
 if(scenario==="uptrend")change+=0.0038;
 if(scenario==="downtrend")change-=0.0038;
 if(scenario==="volatile")change+=Math.sin(tick*1.9)*0.012;
 if(scenario==="stable")change=Math.sin(tick*0.8)*0.00012;
 if(scenario==="crash")change+=tick<7?-0.018:0.0015;
 if(scenario==="surge")change+=tick<7?0.012:-0.002;
 return Math.max(price*0.05,price*(1+change));
}
export function decideTrade(prices:number[],hasPosition:boolean,entryPrice:number,takeProfitPct:number,stopLossPct:number,cooldown:number):StrategyDecision{
 if(prices.length<2)return{action:"hold",reason:"Collecte des premiers points de marché avant de calculer une tendance."};
 const current=prices[prices.length-1],previous=prices[prices.length-2];
 if(hasPosition){
  const pct=(current/entryPrice-1)*100;
  if(pct>=takeProfitPct)return{action:"sell",reason:`Objectif atteint : position à +${pct.toFixed(2)} %, objectif +${takeProfitPct.toFixed(2)} %.`};
  if(pct<=-stopLossPct)return{action:"sell",reason:`Stop-loss déclenché : position à ${pct.toFixed(2)} %, limite -${stopLossPct.toFixed(2)} %.`};
  return{action:"hold",reason:`Position ouverte : ${pct>=0?"+":""}${pct.toFixed(2)} %. Attente de l'objectif ou du stop-loss.`};
 }
 if(cooldown>0)return{action:"hold",reason:`Pause de sécurité : encore ${cooldown} analyse(s) avant un nouvel achat.`};
 const window=prices.slice(-4);
 if(window.length<4)return{action:"hold",reason:"Le bot collecte 4 points de prix pour confirmer la tendance."};
 const first=window[0],trendPct=(current/first-1)*100,average=window.reduce((s,v)=>s+v,0)/window.length;
 const rising=window.slice(1).filter((v,i)=>v>window[i]).length;
 if(trendPct>=0.45&&rising>=2&&current>average&&current>previous)return{action:"buy",reason:`Tendance haussière confirmée : +${trendPct.toFixed(2)} % sur 3 intervalles, prix au-dessus de sa moyenne courte.`};
 return{action:"hold",reason:`Aucun signal confirmé : variation récente ${trendPct>=0?"+":""}${trendPct.toFixed(2)} %. Le bot attend.`};
}