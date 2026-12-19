import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, Play, Pause, Square, Settings, ShieldCheck, RefreshCw, RotateCcw, Bot, Wifi, FlaskConical } from "lucide-react";
import { EMPTY_PAPER_PORTFOLIO, executePaperOrder, markToMarket, type PaperFill, type PaperPortfolio } from "./engine/paper-broker";
import { decideTrade, nextSimulatedPrice, type SimulationScenario } from "./engine/simulation";
import type { ChainId, MarketSnapshot } from "./domain/market";
import { fetchDexScreenerToken } from "./adapters/dexscreener";
import VolumeSimulator from "./VolumeSimulator";

type BotState = "stopped" | "running" | "paused";
type MarketMode = "simulated" | "live";
type ActivityEntry = { id:string; time:string; title:string; detail:string; kind:"info"|"buy"|"sell"|"warning" };
type SavedState = { mode:MarketMode; scenario:SimulationScenario; speed:number; chain:ChainId; token:string; budget:string; orderSize:string; maxLoss:string; maxTrades:string; takeProfit:string; stopLoss:string; portfolio:PaperPortfolio; history:PaperFill[]; spent:number; price:number; prices:number[]; equity:number[]; logs:ActivityEntry[]; signals:number; rejected:number };
const EUR_USD=1.05;
const euro=(n:number)=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(Number.isFinite(n)?n:0);
const names:Record<BotState,string>={stopped:"Arrêté",running:"En fonctionnement",paused:"En pause"};
const scenarioNames:Record<SimulationScenario,string>={uptrend:"Hausse progressive",downtrend:"Baisse progressive",volatile:"Forte volatilité",stable:"Marché stable",crash:"Chute brutale",surge:"Hausse rapide"};
const initialPortfolio:PaperPortfolio={...EMPTY_PAPER_PORTFOLIO,cashUsd:1050};
function loadSaved():Partial<SavedState>{
 try{const raw=window.localStorage.getItem("market-engine-paper-v2");return raw?JSON.parse(raw) as Partial<SavedState>:{};}catch{return{};}
}
function makeLog(title:string,detail:string,kind:ActivityEntry["kind"]="info"):ActivityEntry{return{id:`${Date.now()}-${Math.random()}`,time:new Date().toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit",second:"2-digit"}),title,detail,kind};}
function chartPoints(values:number[],width=320,height=90):string{
 if(values.length<2)return `0,${height/2} ${width},${height/2}`;
 const min=Math.min(...values),max=Math.max(...values),range=max-min||Math.max(Math.abs(max)*0.001,0.000001);
 return values.map((v,i)=>`${(i/(values.length-1))*width},${height-((v-min)/range)*(height-12)-6}`).join(" ");
}

export default function App(){
 const saved=useMemo(()=>loadSaved(),[]);
 const [botState,setBotState]=useState<BotState>("stopped");
 const [activeModule,setActiveModule]=useState<"trading"|"volume">("trading");
 const [mode,setMode]=useState<MarketMode>(saved.mode??"simulated");
 const [scenario,setScenario]=useState<SimulationScenario>(saved.scenario??"uptrend");
 const [speed,setSpeed]=useState(saved.speed??1);
 const [showConfig,setShowConfig]=useState(false);
 const [chain,setChain]=useState<ChainId>(saved.chain??"solana");
 const [token,setToken]=useState(saved.token??"DEMO-SOL");
 const [budget,setBudget]=useState(saved.budget??"1000");
 const [orderSize,setOrderSize]=useState(saved.orderSize??"25");
 const [maxLoss,setMaxLoss]=useState(saved.maxLoss??"30");
 const [maxTrades,setMaxTrades]=useState(saved.maxTrades??"30");
 const [takeProfit,setTakeProfit]=useState(saved.takeProfit??"1.5");
 const [stopLoss,setStopLoss]=useState(saved.stopLoss??"1");
 const [portfolio,setPortfolio]=useState<PaperPortfolio>(saved.portfolio??initialPortfolio);
 const [history,setHistory]=useState<PaperFill[]>(saved.history??[]);
 const [market,setMarket]=useState<MarketSnapshot|null>(null);
 const [price,setPrice]=useState(saved.price??1);
 const [prices,setPrices]=useState<number[]>(saved.prices??[1]);
 const [equity,setEquity]=useState<number[]>(saved.equity??[1000]);
 const [logs,setLogs]=useState<ActivityEntry[]>(saved.logs??[makeLog("Simulation prête","Choisis un scénario puis lance le bot. Le portefeuille contient 1 000 € fictifs.")]);
 const [signals,setSignals]=useState(saved.signals??0);
 const [rejected,setRejected]=useState(saved.rejected??0);
 const [spent,setSpent]=useState(saved.spent??0);
 const [loading,setLoading]=useState(false);
 const [cooldown,setCooldown]=useState(0);
 const portfolioRef=useRef(portfolio),priceRef=useRef(price),pricesRef=useRef(prices),spentRef=useRef(spent),tickRef=useRef(0),cooldownRef=useRef(cooldown),tradesRef=useRef(portfolio.trades);
 useEffect(()=>{portfolioRef.current=portfolio},[portfolio]);
 useEffect(()=>{priceRef.current=price},[price]);
 useEffect(()=>{pricesRef.current=prices},[prices]);
 useEffect(()=>{spentRef.current=spent},[spent]);
 useEffect(()=>{cooldownRef.current=cooldown},[cooldown]);
 useEffect(()=>{tradesRef.current=portfolio.trades},[portfolio.trades]);

 useEffect(()=>{
  const data:SavedState={mode,scenario,speed,chain,token,budget,orderSize,maxLoss,maxTrades,takeProfit,stopLoss,portfolio,history,spent,price,prices,equity,logs,signals,rejected};
  try{window.localStorage.setItem("market-engine-paper-v2",JSON.stringify(data));}catch{/* storage can be disabled; app remains usable */}
 },[mode,scenario,speed,chain,token,budget,orderSize,maxLoss,maxTrades,takeProfit,stopLoss,portfolio,history,spent,price,prices,equity,logs,signals,rejected]);

 function addLog(title:string,detail:string,kind:ActivityEntry["kind"]="info"){setLogs(old=>[makeLog(title,detail,kind),...old].slice(0,60));}
 function applyPrice(nextPrice:number,snapshot:MarketSnapshot|null,advanceTick=true,evaluate=true){
  if(!Number.isFinite(nextPrice)||nextPrice<=0){addLog("Prix invalide","Le point de marché a été ignoré.","warning");return;}
  if(advanceTick){tickRef.current+=1;}
  priceRef.current=nextPrice;setPrice(nextPrice);if(snapshot)setMarket(snapshot);
  const nextPrices=[...pricesRef.current,nextPrice].slice(-32);pricesRef.current=nextPrices;setPrices(nextPrices);
  const p=portfolioRef.current;
  if(!evaluate){const currentEquity=markToMarket(p,nextPrice).equityUsd/EUR_USD;setEquity(old=>[...old,currentEquity].slice(-32));addLog("Marché actualisé","Prix actualisé sans transaction : le bot n’est pas en fonctionnement.");return;}
  const decision=decideTrade(nextPrices,p.tokenQuantity>0,p.averageEntryPriceUsd,Number(takeProfit),Number(stopLoss),cooldownRef.current);
  const totalPnl=markToMarket(p,nextPrice).totalPnlUsd/EUR_USD;
  const lossLimit=Math.max(0,Number(maxLoss)||0);
  let action=decision.action,reason=decision.reason,autoStop=false;
  if(lossLimit>0&&totalPnl<=-lossLimit){if(p.tokenQuantity>0){action="sell";reason=`Limite de perte globale atteinte (${euro(totalPnl)}). Fermeture de la position et arrêt de sécurité.`;}else{action="hold";reason=`Limite de perte globale atteinte (${euro(totalPnl)}). Arrêt de sécurité.`;}autoStop=true;}
  if(tradesRef.current>=Math.max(1,Number(maxTrades)||1)&&action==="buy"){action="hold";reason=`Limite de ${maxTrades} transactions atteinte : aucun nouvel achat. Les ventes de clôture restent autorisées.`;autoStop=true;}
  setSignals(v=>v+(action!=="hold"?1:0));
  if(action==="buy"&&spentRef.current+Number(orderSize)>Number(budget)){action="hold";reason="Budget total atteint : aucun nouvel achat n'est autorisé.";}
  if(action==="buy"||action==="sell"){
   const amount=action==="buy"?Number(orderSize)*EUR_USD:p.tokenQuantity*nextPrice;
   const fill=executePaperOrder(p,{id:`paper-${Date.now()}-${tradesRef.current}`,chain,tokenAddress:token.trim()||"DEMO-SOL",side:action,amountUsd:amount,referencePriceUsd:nextPrice,feeBps:30,slippageBps:20,createdAt:new Date().toISOString()});
   if(fill.status==="filled"){
    portfolioRef.current=fill.portfolio;setPortfolio(fill.portfolio);setHistory(old=>[fill,...old].slice(0,100));tradesRef.current=fill.portfolio.trades;
    if(action==="buy"){spentRef.current+=Number(orderSize);setSpent(spentRef.current);setCooldown(2);cooldownRef.current=2;addLog("Achat simulé exécuté",`${euro(Number(orderSize))} engagés à ${nextPrice.toPrecision(7)} $. ${reason}`,"buy");}
    else{setCooldown(3);cooldownRef.current=3;addLog("Vente simulée exécutée",`Position vendue à ${nextPrice.toPrecision(7)} $. ${reason}`,"sell");}
   }else{setRejected(v=>v+1);addLog("Ordre refusé",fill.reason??"Ordre impossible.","warning");}
  }else{addLog("Analyse terminée",reason,"info");if(cooldownRef.current>0){cooldownRef.current-=1;setCooldown(cooldownRef.current);}}
  const updated=portfolioRef.current;
  const currentEquity=markToMarket(updated,nextPrice).equityUsd/EUR_USD;
  setEquity(old=>[...old,currentEquity].slice(-32));
  if(autoStop){setBotState("stopped");addLog("Arrêt de sécurité","Le bot a arrêté les nouvelles opérations.","warning");}
 }

 async function runLiveCycle(evaluate=true){
  if(!token.trim()||token==="DEMO-SOL"){addLog("Adresse nécessaire","En mode marché réel, colle l'adresse du contrat du token.","warning");setBotState("paused");return;}
  setLoading(true);
  try{
   const snap=await fetchDexScreenerToken(chain,token);
   const previous=priceRef.current;
   applyPrice(snap.priceUsd,{...snap,observedAt:new Date().toISOString()},true,evaluate);
   const change=previous>0?(snap.priceUsd/previous-1)*100:0;
   addLog("Données DexScreener reçues",`Prix ${snap.priceUsd.toPrecision(7)} $. Variation depuis le dernier relevé : ${change>=0?"+":""}${change.toFixed(3)} %.`);
  }catch(error){addLog("Connexion au marché impossible",error instanceof Error?error.message:"Erreur inconnue.","warning");}
  finally{setLoading(false);}
 }
 function runSimCycle(evaluate=true){
  const nextTick=tickRef.current+1;
  const next=nextSimulatedPrice(priceRef.current,nextTick,scenario);
  const snap:MarketSnapshot={chain,venue:chain==="solana"?"raydium":chain==="bnb"?"pancakeswap":"uniswap",pair:"MARCHÉ-SIMULÉ",priceUsd:next,volume24hUsd:250000+Math.abs(Math.sin(nextTick))*150000,liquidityUsd:85000,observedAt:new Date().toISOString(),dataMode:"demo"};
  applyPrice(next,snap,true,evaluate);
 }
 function start(){if(mode==="live"&&(!token.trim()||token==="DEMO-SOL")){setShowConfig(true);addLog("Configuration requise","Renseigne l'adresse réelle du token pour le mode marché réel.","warning");return;}setBotState("running");addLog("Bot démarré",mode==="simulated"?`Marché fictif : ${scenarioNames[scenario]}. Une analyse toutes les 2 secondes.`:"Marché réel DexScreener, portefeuille fictif. Une analyse toutes les 15 secondes.");if(mode==="simulated")runSimCycle();else void runLiveCycle();}
 function stop(){setBotState("stopped");addLog("Bot arrêté","Aucune nouvelle opération ne sera effectuée.");}
 function pause(){setBotState("paused");addLog("Bot en pause","Les analyses automatiques et les nouveaux ordres sont suspendus.");}
 function reset(){if(!window.confirm("Réinitialiser le portefeuille, les transactions et les statistiques de simulation ?"))return;setBotState("stopped");const fresh:PaperPortfolio={...EMPTY_PAPER_PORTFOLIO,cashUsd:Math.max(1,Number(budget)||1000)*EUR_USD};portfolioRef.current=fresh;setPortfolio(fresh);setHistory([]);setSpent(0);spentRef.current=0;setPrice(1);priceRef.current=1;setPrices([1]);pricesRef.current=[1];setEquity([Number(budget)||1000]);setLogs([makeLog("Simulation réinitialisée",`Nouveau capital : ${euro(Number(budget)||1000)} fictifs.`)]);setSignals(0);setRejected(0);tickRef.current=0;setCooldown(0);cooldownRef.current=0;setMarket(null);}
 function refresh(){if(mode==="simulated"){runSimCycle(false);return;}void runLiveCycle(false);}
 useEffect(()=>{if(botState!=="running")return;const interval=window.setInterval(()=>{if(mode==="simulated")runSimCycle();else void runLiveCycle();},mode==="simulated"?Math.max(500,2000/speed):15000);return()=>window.clearInterval(interval);},[botState,mode,scenario,speed,chain,token,budget,orderSize,maxLoss,maxTrades,takeProfit,stopLoss]);
 const mtm=markToMarket(portfolio,price),pnl=mtm.totalPnlUsd/EUR_USD;
 const totalCapital=portfolio.cashUsd/EUR_USD+mtm.marketValueUsd/EUR_USD;
 const buys=history.filter(f=>f.status==="filled"&&f.order.side==="buy").length,sells=history.filter(f=>f.status==="filled"&&f.order.side==="sell").length;
 const priceLine=chartPoints(prices),equityLine=chartPoints(equity);
 return <div className="simple-app">
  <header className="simple-header"><div className="simple-brand"><span><Activity size={21}/></span><div><b>MARKET ENGINE</b><small>LABORATOIRE DE TRADING</small></div></div><span className={mode==="simulated"?"simple-mode":"simple-mode live"}><i/>{mode==="simulated"?"MARCHÉ FICTIF":"MARCHÉ RÉEL · PAPER"}</span></header>
  <div className="module-tabs"><button className={activeModule==="trading"?"active":""} onClick={()=>setActiveModule("trading")}><Bot size={15}/> Trading Bot</button><button className={activeModule==="volume"?"active":""} onClick={()=>setActiveModule("volume")}><Activity size={15}/> Volume Simulator</button></div>
  {activeModule==="volume"?<VolumeSimulator/>:<main className="simple-main">
   <div className="simple-intro"><p>TON ESPACE DE TEST</p><h1>Bonjour 👋</h1><span>Observe, teste et comprends chaque décision du bot.</span></div>
   <div className="sim-mode-switch"><button className={mode==="simulated"?"selected":""} onClick={()=>{setMode("simulated");setBotState("stopped");priceRef.current=1;setPrice(1);pricesRef.current=[1];setPrices([1]);setMarket(null);addLog("Mode changé","Tu utilises maintenant un marché entièrement fictif.");}}><FlaskConical size={17}/> Marché simulé</button><button className={mode==="live"?"selected":""} onClick={()=>{setMode("live");setBotState("stopped");priceRef.current=0;setPrice(0);pricesRef.current=[];setPrices([]);setMarket(null);addLog("Mode changé","Prix DexScreener réels, transactions toujours fictives.");}}><Wifi size={17}/> Prix réels</button></div>
   <section className="simple-status"><div><small>ÉTAT DU BOT</small><b className={botState}>{names[botState]}</b><small className="status-explain">{botState==="running"?(mode==="simulated"?"Analyse automatique toutes les 2 secondes":"Analyse automatique toutes les 15 secondes"):botState==="paused"?"En attente de reprise":"Prêt à démarrer"}</small></div><span className={botState==="running"?"simple-live":""}/></section>
   <section className="simple-controls"><button className="simple-start" onClick={start} disabled={loading||botState==="running"}><Play size={19} fill="currentColor"/> Lancer le bot</button><div><button onClick={pause} disabled={botState!=="running"}><Pause size={17}/> Pause</button><button onClick={stop} disabled={botState==="stopped"}><Square size={16}/> Arrêter</button></div><button className="simple-config" onClick={()=>setShowConfig(true)}><Settings size={18}/> Configurer mon bot <span>›</span></button></section>
   {mode==="simulated"&&<section className="simple-card scenario-card"><div className="simple-card-head"><h2>Scénario de marché</h2><span><FlaskConical size={14}/> 100 % fictif</span></div><label className="scenario-select">Comportement du prix<select value={scenario} onChange={e=>{setScenario(e.target.value as SimulationScenario);setBotState("stopped");addLog("Scénario modifié",`Nouveau scénario : ${scenarioNames[e.target.value as SimulationScenario]}.`);}}>{Object.entries(scenarioNames).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label className="scenario-select">Vitesse de simulation<select value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value={0.5}>Lente · 1 analyse / 4 s</option><option value={1}>Normale · 1 analyse / 2 s</option><option value={2}>Rapide · 1 analyse / 1 s</option><option value={4}>Très rapide · 2 analyses / s</option></select></label><p className="simple-hint">Le prix évolue automatiquement. Change de scénario pour observer les réactions du bot. « Marché stable » sert à vérifier qu'il sait aussi ne rien faire.</p></section>}
   <section className="simple-card"><div className="simple-card-head"><h2>Portefeuille virtuel</h2><span><ShieldCheck size={14}/> Aucun argent réel</span></div><div className="simple-balance"><small>Capital total estimé</small><strong>{euro(totalCapital)}</strong><span className={pnl>=0?"gain":"loss"}>{pnl>=0?"+":""}{euro(pnl)} ({((pnl/(Number(budget)||1000))*100).toFixed(2)} %)</span></div><div className="simple-metrics"><div><small>Solde disponible</small><b>{euro(portfolio.cashUsd/EUR_USD)}</b></div><div><small>Valeur des tokens</small><b>{euro(mtm.marketValueUsd/EUR_USD)}</b></div><div><small>Volume virtuel</small><b>{euro(portfolio.executedVolumeUsd/EUR_USD)}</b></div><div><small>Frais cumulés</small><b>{euro(portfolio.feesPaidUsd/EUR_USD)}</b></div><div><small>Achats / ventes</small><b>{buys} / {sells}</b></div><div><small>P&L réalisé</small><b className={portfolio.realizedPnlUsd>=0?"gain":"loss"}>{euro(portfolio.realizedPnlUsd/EUR_USD)}</b></div></div><button className="simple-reset" onClick={reset}><RotateCcw size={15}/> Réinitialiser la simulation</button></section>
   <section className="simple-card"><div className="simple-card-head"><h2>Marché du token</h2><button className="simple-refresh" onClick={refresh} disabled={loading}><RefreshCw size={14}/> {loading?"Chargement":"Actualiser"}</button></div><div className="simple-market"><div><small>Prix actuel</small><b>{price.toPrecision(7)} $</b></div><div><small>Variation 24 h</small><b>{market?.dataMode==="live-readonly"?"Voir DexScreener":mode==="simulated"?scenarioNames[scenario]:"En attente"}</b></div><div><small>Liquidité</small><b>{market?euro(market.liquidityUsd/EUR_USD):mode==="simulated"?"85 000 €":"—"}</b></div></div><div className="chart-wrap"><div><b>Évolution du prix</b><small>{mode==="simulated"?"DONNÉES FICTIVES":"DONNÉES DEXSCREENER"}</small></div><svg viewBox="0 0 320 90" role="img" aria-label="Graphique de l'évolution du prix"><polyline points={priceLine} fill="none" stroke="#8fa4ff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></div><div className="chart-wrap"><div><b>Évolution du capital</b><small>VALEUR DU PORTEFEUILLE</small></div><svg viewBox="0 0 320 90" role="img" aria-label="Graphique de l'évolution du capital"><polyline points={equityLine} fill="none" stroke="#62d8a8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></div><p className="simple-message">{market?.dataMode==="live-readonly"?"Prix réel en lecture seule. Les ordres restent simulés.":mode==="simulated"?"Le prix est généré par le scénario choisi. Aucune donnée fictive n'est présentée comme réelle.":"Colle l'adresse du token puis actualise le marché."}</p></section>
   <section className="simple-card"><div className="simple-card-head"><h2><Bot size={17}/> Activité du bot</h2><span>{signals} signal(s) · {rejected} refus</span></div><div className="activity-stats"><div><small>Dernière analyse</small><b>{logs[0]?.time??"—"}</b></div><div><small>Prochaine analyse</small><b>{botState==="running"?(mode==="simulated"?"Dans 2 s":"Dans 15 s"):"En pause"}</b></div></div><div className="activity-feed">{logs.slice(0,12).map(item=><div className={`activity-row ${item.kind}`} key={item.id}><span className="activity-dot"/><div><b>{item.title}</b><p>{item.detail}</p><small>{item.time}</small></div></div>)}</div></section>
   <section className="simple-card"><div className="simple-card-head"><h2>Historique des transactions</h2><span>{history.length} / 100</span></div>{history.length===0?<p className="simple-hint">Aucune transaction pour le moment. Lance le scénario « Hausse progressive » pour observer un premier signal d'achat.</p>:history.slice(0,12).map((f,i)=><div className="simple-history" key={f.order.id+i}><b className={f.order.side}>{f.order.side==="buy"?"Achat":"Vente"}</b><span>{euro(f.order.amountUsd/EUR_USD)} · {f.fillPriceUsd.toPrecision(6)} $ · frais {euro(f.feeUsd/EUR_USD)}</span><small>{new Date(f.order.createdAt).toLocaleTimeString("fr-FR")}</small></div>)}</section>
   <p className="simple-footnote">Simulation uniquement. Le mode « Prix réels » lit les prix publics DexScreener mais n'envoie aucune transaction. Les scénarios fictifs ne reproduisent pas exactement les conditions d'un marché réel.</p>
  </main>}
  {showConfig&&<div className="simple-overlay" onClick={()=>setShowConfig(false)}><div className="simple-modal" onClick={e=>e.stopPropagation()}><div className="simple-modal-head"><h2>Configurer mon bot</h2><button onClick={()=>setShowConfig(false)}>✕</button></div><label>Réseau<select value={chain} onChange={e=>setChain(e.target.value as ChainId)}><option value="solana">Solana</option><option value="ethereum">Ethereum</option><option value="base">Base</option><option value="bnb">BNB Chain</option></select></label><label>Adresse du token<input value={token} onChange={e=>setToken(e.target.value)} placeholder={mode==="simulated"?"Facultatif en mode fictif":"Adresse du contrat du token"}/></label><label>Capital initial (€)<input type="number" min="1" value={budget} onChange={e=>setBudget(e.target.value)}/></label><label>Montant par achat (€)<input type="number" min="1" value={orderSize} onChange={e=>setOrderSize(e.target.value)}/></label><label>Perte maximale globale (€)<input type="number" min="1" value={maxLoss} onChange={e=>setMaxLoss(e.target.value)}/></label><label>Nombre maximum de transactions<input type="number" min="1" max="500" value={maxTrades} onChange={e=>setMaxTrades(e.target.value)}/></label><label>Objectif de bénéfice (%)<input type="number" min="0.1" max="100" step="0.1" value={takeProfit} onChange={e=>setTakeProfit(e.target.value)}/></label><label>Stop-loss de position (%)<input type="number" min="0.1" max="100" step="0.1" value={stopLoss} onChange={e=>setStopLoss(e.target.value)}/></label><button className="simple-save" onClick={()=>{setShowConfig(false);addLog("Configuration enregistrée","Les paramètres du bot ont été mis à jour.");}} disabled={Number(budget)<=0||Number(orderSize)<=0||Number(maxLoss)<=0||Number(maxTrades)<=0||Number(takeProfit)<=0||Number(stopLoss)<=0}>Enregistrer</button></div></div>}
 </div>;
}