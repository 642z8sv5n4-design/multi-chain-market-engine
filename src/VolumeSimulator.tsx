import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, Square, RotateCcw, FlaskConical, ArrowDownToLine, ArrowUpFromLine, Settings2 } from "lucide-react";
import type { ChainId } from "./domain/market";
import { fetchDexScreenerToken } from "./adapters/dexscreener";
import SimulationMarketChart from "./components/SimulationMarketChart";

type Scenario = "low" | "medium" | "high" | "repeat" | "alternate" | "multi";
type Tx = { id:number; time:string; timestamp:number; wallet:string; side:"buy"|"sell"; amount:number; fee:number; networkFee:number; slippageCost:number };
const presets:Record<Scenario,{label:string;frequency:number;buyShare:number}> = {
 low:{label:"Activité faible",frequency:3000,buyShare:50},
 medium:{label:"Activité moyenne",frequency:1500,buyShare:50},
 high:{label:"Activité élevée",frequency:500,buyShare:50},
 repeat:{label:"Transactions répétées",frequency:700,buyShare:50},
 alternate:{label:"Alternance achats / ventes",frequency:1000,buyShare:50},
 multi:{label:"Plusieurs portefeuilles",frequency:900,buyShare:50}
};
const money=(n:number)=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(Number.isFinite(n)?n:0);
const safeNum=(v:string,min:number,max:number)=>Math.min(max,Math.max(min,Number(v)||min));

export default function VolumeSimulator(){
 const [chain,setChain]=useState<ChainId>("solana"),[token,setToken]=useState(""),[wallets,setWallets]=useState("5"),[capital,setCapital]=useState("1000"),[order,setOrder]=useState("10"),[count,setCount]=useState("100"),[frequency,setFrequency]=useState("1000"),[buyShare,setBuyShare]=useState("50"),[duration,setDuration]=useState("5"),[platformFeePct,setPlatformFeePct]=useState("0.30"),[networkFee,setNetworkFee]=useState("0.00"),[slippagePct,setSlippagePct]=useState("0.20");
 const [scenario,setScenario]=useState<Scenario>("medium"),[state,setState]=useState<"stopped"|"running"|"paused">("stopped");
 const [txs,setTxs]=useState<Tx[]>([]),[volume,setVolume]=useState(0),[fees,setFees]=useState(0),[used,setUsed]=useState(0),[buys,setBuys]=useState(0),[sells,setSells]=useState(0),[tick,setTick]=useState(0),[realVolume,setRealVolume]=useState<number|null>(null),[liquidity,setLiquidity]=useState<number|null>(null),[marketPriceUsd,setMarketPriceUsd]=useState<number|null>(null),[pairAddress,setPairAddress]=useState<string|null>(null),[marketError,setMarketError]=useState(""),[loading,setLoading]=useState(false);
 const timer=useRef<number|null>(null), tickRef=useRef(0), volumeRef=useRef(0), feeRef=useRef(0), usedRef=useRef(0), txRef=useRef<Tx[]>([]), startedAtRef=useRef<number|null>(null);
 const maxCount=safeNum(count,1,10000), amount=safeNum(order,0.01,100000), capitalValue=safeNum(capital,1,10000000), walletCount=safeNum(wallets,1,100), interval=safeNum(frequency,100,60000), durationMs=safeNum(duration,1,1440)*60000, venueRate=safeNum(platformFeePct,0,10)/100, networkCost=safeNum(networkFee,0,1000), slipRate=safeNum(slippagePct,0,20)/100;
 const theoreticalImpact=liquidity&&liquidity>0?Math.min(100,(volume/liquidity)*100):null;
 const comparison=realVolume!==null?realVolume+volume:null;
 function stop(){setState("stopped");if(timer.current!==null){window.clearInterval(timer.current);timer.current=null;}}
 function reset(){stop();setTxs([]);txRef.current=[];setVolume(0);volumeRef.current=0;setFees(0);feeRef.current=0;setUsed(0);usedRef.current=0;setBuys(0);setSells(0);setTick(0);tickRef.current=0;startedAtRef.current=null;}
 function oneTick(){
  if(tickRef.current>=maxCount || (startedAtRef.current!==null&&Date.now()-startedAtRef.current>=durationMs)){stop();return;}
  const index=tickRef.current, isAlternate=scenario==="alternate", buy=isAlternate?index%2===0:((index*37)%100)<safeNum(buyShare,0,100);
  const fee=amount*venueRate, slip=amount*slipRate, wallet=(index%walletCount)+1;
  const totalCost=fee+networkCost+slip;
  const requiredCapital=(buy?amount:0)+totalCost;
  if(usedRef.current+requiredCapital>capitalValue){stop();return;}
  const entry:Tx={id:index+1,time:new Date().toLocaleTimeString("fr-FR"),timestamp:Date.now(),wallet:`Wallet virtuel ${wallet}`,side:buy?"buy":"sell",amount,fee,networkFee:networkCost,slippageCost:slip};
  tickRef.current+=1;volumeRef.current+=amount;feeRef.current+=totalCost;usedRef.current+=requiredCapital;
  setTick(tickRef.current);setVolume(volumeRef.current);setFees(feeRef.current);setUsed(usedRef.current);
  if(buy)setBuys(v=>v+1);else setSells(v=>v+1);
  txRef.current=[entry,...txRef.current].slice(0,200);setTxs(txRef.current);
  if(tickRef.current>=maxCount||usedRef.current>=capitalValue){stop();}
 }
 function start(){if(state==="running")return;if(tickRef.current>=maxCount||usedRef.current>=capitalValue){return;}startedAtRef.current=Date.now();setState("running");oneTick();if(tickRef.current<maxCount&&usedRef.current<capitalValue)timer.current=window.setInterval(oneTick,interval);}
 function pause(){stop();setState("paused");}
 async function loadMarket(){if(!token.trim()){setMarketError("Saisis l’adresse du token.");return;}setLoading(true);setMarketError("");try{const data=await fetchDexScreenerToken(chain,token);setRealVolume(data.volume24hUsd);setLiquidity(data.liquidityUsd);setMarketPriceUsd(data.priceUsd);setPairAddress(data.pair);}catch(error){setRealVolume(null);setLiquidity(null);setMarketPriceUsd(null);setPairAddress(null);setMarketError(error instanceof Error?error.message:"Impossible de charger ce marché.");}finally{setLoading(false);}}
 useEffect(()=>()=>{if(timer.current!==null)window.clearInterval(timer.current);},[]);
 useEffect(()=>{if(!token.trim()){setPairAddress(null);setMarketError("");return;}const id=window.setTimeout(()=>{void loadMarket();},650);return()=>window.clearTimeout(id);},[token,chain]);
 useEffect(()=>{if(state!=="running"||timer.current===null)return;window.clearInterval(timer.current);timer.current=window.setInterval(oneTick,interval);return()=>{if(timer.current!==null)window.clearInterval(timer.current);};},[interval]);
 const chart=useMemo(()=>{const vals=[0,...txs.slice().reverse().map((_,i)=>Math.min(volume,(i+1)*amount))];const max=Math.max(1,...vals);return vals.map((v,i)=>`${i/(Math.max(1,vals.length-1))*320},${84-(v/max)*72}`).join(" ");},[txs,volume,amount]);
 const tokenChart=useMemo(()=>{
  const ordered=txs.slice().reverse();
  if(marketPriceUsd===null||marketPriceUsd<=0||ordered.length===0)return null;
  let imbalance=0;
  const prices=[marketPriceUsd,...ordered.map(tx=>{
   imbalance+=tx.side==="buy"?tx.amount:-tx.amount;
   const relative=liquidity&&liquidity>0?Math.max(-0.08,Math.min(0.08,(imbalance/liquidity)*0.1)):0;
   return marketPriceUsd*(1+relative);
  })];
  const low=Math.min(...prices),high=Math.max(...prices),span=Math.max(high-low,marketPriceUsd*0.0001);
  const points=prices.map((p,i)=>`${i/(Math.max(1,prices.length-1))*320},${82-((p-low)/span)*66}`).join(" ");
  const bars=ordered.map((tx,i)=>({x:i/(Math.max(1,ordered.length-1))*320,buy:tx.side==="buy",h:Math.max(2,Math.min(18,tx.amount/Math.max(0.01,amount)*12))}));
  return {points,bars,first:prices[0],last:prices[prices.length-1]};
 },[txs,marketPriceUsd,liquidity,amount]);
 return <div className="vs-wrap">
  <div className="vs-intro"><div className="vs-kicker"><FlaskConical size={15}/> LABORATOIRE · SIMULATION UNIQUEMENT</div><h1>Volume Simulator</h1><p>Étudie l'effet de transactions virtuelles répétées sans envoyer d'ordres ni modifier le volume public.</p></div>
  <div className="vs-warning">Toutes les transactions, portefeuilles et volumes de ce module sont fictifs. Ils ne seront jamais publiés sur DexScreener ou une blockchain. Les ordres sont bloqués si le capital fictif restant ne couvre pas le montant et les coûts estimés.</div>
  <section className="vs-card"><div className="vs-head"><h2><Settings2 size={17}/> Paramètres</h2><span>CONFIGURATION</span></div>
   <div className="vs-grid"><label>Blockchain<select value={chain} onChange={e=>setChain(e.target.value as ChainId)}><option value="solana">Solana</option><option value="ethereum">Ethereum</option><option value="base">Base</option><option value="bnb">BNB Chain</option></select></label><label>Token / contrat<input value={token} onChange={e=>setToken(e.target.value)} onBlur={()=>{if(token.trim())void loadMarket();}} placeholder="Colle l’adresse du token ici"/><small className="vs-field-hint">{loading?"Recherche du marché réel…":marketError?marketError:pairAddress?"Marché réel connecté · graphique prêt":"Le marché réel se charge automatiquement après saisie."}</small></label><label>Portefeuilles virtuels<input type="number" min="1" max="100" value={wallets} onChange={e=>setWallets(e.target.value)}/></label><label>Capital fictif (€)<input type="number" min="1" value={capital} onChange={e=>setCapital(e.target.value)}/></label><label>Montant par transaction (€)<input type="number" min="0.01" value={order} onChange={e=>setOrder(e.target.value)}/></label><label>Nombre max. de transactions<input type="number" min="1" max="10000" value={count} onChange={e=>setCount(e.target.value)}/></label><label>Fréquence (ms)<input type="number" min="100" value={frequency} onChange={e=>setFrequency(e.target.value)}/></label><label>Part des achats (%)<input type="number" min="0" max="100" value={buyShare} onChange={e=>setBuyShare(e.target.value)}/></label><label>Durée maximale (minutes)<input type="number" min="1" max="1440" value={duration} onChange={e=>setDuration(e.target.value)}/></label><label>Frais DEX / plateforme (%)<input type="number" min="0" max="10" step="0.01" value={platformFeePct} onChange={e=>setPlatformFeePct(e.target.value)}/></label><label>Frais réseau estimés / transaction (€)<input type="number" min="0" max="1000" step="0.001" value={networkFee} onChange={e=>setNetworkFee(e.target.value)}/></label><label>Slippage estimé (%)<input type="number" min="0" max="20" step="0.01" value={slippagePct} onChange={e=>setSlippagePct(e.target.value)}/></label></div>
   <label className="vs-scenario">Scénario prédéfini<select value={scenario} onChange={e=>{setScenario(e.target.value as Scenario);setFrequency(String(presets[e.target.value as Scenario].frequency));setBuyShare(String(presets[e.target.value as Scenario].buyShare));}}>{Object.entries(presets).map(([v,p])=><option value={v} key={v}>{p.label}</option>)}</select></label>
   <div className="vs-actions"><button className="vs-start" onClick={start} disabled={state==="running"||tick>=maxCount||used>=capitalValue}><Play size={16}/> Lancer la simulation</button><button onClick={pause} disabled={state!=="running"}><Pause size={16}/> Pause</button><button onClick={stop} disabled={state==="stopped"}><Square size={15}/> Arrêter</button><button onClick={reset}><RotateCcw size={15}/> Réinitialiser</button></div>
   <div className="vs-state"><span className={state}/><b>{state==="running"?"Simulation en cours":state==="paused"?"Simulation en pause":"Simulation arrêtée"}</b><span>{tick} / {maxCount} transactions</span></div>
  </section>
  <section className="vs-card"><div className="vs-head"><h2>Résultats simulés</h2><span>DONNÉES FICTIVES</span></div><div className="vs-stats"><div><small>Volume simulé</small><b>{money(volume)}</b></div><div><small>Achats / ventes</small><b>{buys} / {sells}</b></div><div><small>Portefeuilles virtuels</small><b>{walletCount}</b></div><div><small>Capital engagé estimé</small><b>{money(used)}</b></div><div><small>Coût total estimé (DEX + réseau + slippage)</small><b>{money(fees)}</b></div><div><small>Capital fictif restant</small><b>{money(Math.max(0,capitalValue-used))}</b></div></div>
   <div className="vs-chart"><div><b>Volume cumulé simulé</b><small>EUR · FICTIF</small></div><svg viewBox="0 0 320 90" role="img" aria-label="Courbe du volume fictif"><polyline points={chart} fill="none" stroke="#91a8ff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
   <div className="vs-chart vs-live-chart"><div><b>Graphique réel + simulation</b><small>{pairAddress?"MARCHÉ RÉEL + ORDRES VIRTUELS":"EN ATTENTE DU TOKEN"}</small></div><SimulationMarketChart chain={chain} pairAddress={pairAddress} marketPriceUsd={marketPriceUsd} liquidityUsd={liquidity} txs={txs}/>{marketError&&<p className="vs-error">{marketError}</p>}{pairAddress&&<a href={`https://dexscreener.com/${chain==="bnb"?"bsc":chain}/${pairAddress}`} target="_blank" rel="noreferrer">Ouvrir le marché réel sur DexScreener ↗</a>}</div>
   <div className="vs-chart vs-token-chart"><div><b>Trajectoire hypothétique du token</b><small>{marketPriceUsd===null?"PRIX RÉEL À CHARGER":"BASE RÉELLE · PARCOURS FICTIF"}</small></div>
    {tokenChart?<><div className="vs-token-price"><span>Prix de référence : {tokenChart.first.toPrecision(6)} $</span><strong>Prix final simulé : {tokenChart.last.toPrecision(6)} $</strong></div><svg viewBox="0 0 320 110" role="img" aria-label="Trajectoire hypothétique du prix avec barres de volume simulé"><line x1="0" y1="88" x2="320" y2="88" stroke="rgba(255,255,255,.12)"/>{tokenChart.bars.map((bar,i)=><rect key={i} x={Math.max(0,bar.x-1.5)} y={88-bar.h} width="3" height={bar.h} rx="1" fill={bar.buy?"#4fbd91":"#e17b83"} opacity=".55"/>)}<polyline points={tokenChart.points} fill="none" stroke="#91a8ff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg><div className="vs-chart-legend"><span><i className="buy"/> Achats virtuels</span><span><i className="sell"/> Ventes virtuelles</span><span><i className="line"/> Prix hypothétique</span></div></>:<p className="vs-empty">Charge d'abord le marché du token, puis lance la simulation pour afficher sa trajectoire hypothétique et les volumes virtuels.</p>}
    <small>Visualisation illustrative calculée à partir du dernier prix DexScreener et des ordres fictifs. Ce n'est pas un historique réel, une prévision de prix ou une modification du graphique public.</small>
   </div>
   <div className="vs-market"><div><b>Comparaison avec le marché</b><button onClick={loadMarket} disabled={loading||!token.trim()}>{loading?"Chargement…":"Charger DexScreener"}</button></div><p>Volume réel 24 h : <strong>{realVolume===null?"Non chargé":money(realVolume)}</strong></p><p>Volume simulé : <strong>{money(volume)} · fictif</strong></p><p>Somme indicative (pas un volume public) : <strong>{comparison===null?"—":money(comparison)}</strong></p><p>Liquidité réelle observée : <strong>{liquidity===null?"Non chargée":money(liquidity)}</strong></p><p>Rapport volume simulé / liquidité : <strong>{theoreticalImpact===null?"—":theoreticalImpact.toFixed(3)+" %"}</strong></p><small>Le rapport est un indicateur arithmétique, pas une prévision de variation du prix ou d'impact réel sur le marché.</small></div>
  </section>
  <section className="vs-card"><div className="vs-head"><h2>Historique des transactions virtuelles</h2><span>{txs.length} affichées</span></div>{txs.length===0?<p className="vs-empty">Aucune transaction simulée. Configure les paramètres puis lance le module.</p>:txs.slice(0,30).map(tx=><div className="vs-tx" key={tx.id}><span className={tx.side}>{tx.side==="buy"?<ArrowDownToLine size={15}/>:<ArrowUpFromLine size={15}/>}{tx.side==="buy"?"Achat":"Vente"}</span><b>{money(tx.amount)}</b><small>{tx.wallet} · DEX {money(tx.fee)} · réseau {money(tx.networkFee)} · slippage {money(tx.slippageCost)}</small><time>{tx.time}</time></div>)}</section>
  <p className="vs-foot">Les coûts sont paramétrables et estimatifs : frais DEX, réseau et slippage. Les frais réels varient selon le pool, la congestion, la route et les paramètres de priorité. Les cycles virtuels ne sont pas transmis aux plateformes de marché.</p>
 </div>;
}
