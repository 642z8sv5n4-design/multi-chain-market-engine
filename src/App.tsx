import { useEffect, useRef, useState } from "react";
import { Activity, Play, Pause, Square, Settings, ShieldCheck, RefreshCw } from "lucide-react";
import { EMPTY_PAPER_PORTFOLIO, executePaperOrder, markToMarket, type PaperFill, type PaperPortfolio } from "./engine/paper-broker";
import type { ChainId, MarketSnapshot } from "./domain/market";
import { fetchDexScreenerToken } from "./adapters/dexscreener";

type BotState = "stopped" | "running" | "paused";
const EUR_USD = 1.05;
const euro = (n:number) => new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:2}).format(n);
const labels:Record<BotState,string> = {stopped:"Arrêté",running:"En fonctionnement",paused:"En pause"};

export default function App() {
  const [botState,setBotState]=useState<BotState>("stopped");
  const [showConfig,setShowConfig]=useState(false);
  const [chain,setChain]=useState<ChainId>("solana");
  const [token,setToken]=useState("");
  const [budget,setBudget]=useState("500");
  const [orderSize,setOrderSize]=useState("25");
  const [maxLoss,setMaxLoss]=useState("30");
  const [saved,setSaved]=useState(false);
  const [portfolio,setPortfolio]=useState<PaperPortfolio>(EMPTY_PAPER_PORTFOLIO);
  const [history,setHistory]=useState<PaperFill[]>([]);
  const [market,setMarket]=useState<MarketSnapshot|null>(null);
  const [message,setMessage]=useState("Configure ton token pour commencer.");
  const [loading,setLoading]=useState(false);
  const [spent,setSpent]=useState(0);
  const [baseline,setBaseline]=useState<number|null>(null);
  const [lastPrice,setLastPrice]=useState<number|null>(null);
  const portfolioRef=useRef(portfolio);
  const spentRef=useRef(spent);
  const baselineRef=useRef(baseline);
  useEffect(()=>{portfolioRef.current=portfolio},[portfolio]);
  useEffect(()=>{spentRef.current=spent},[spent]);
  useEffect(()=>{baselineRef.current=baseline},[baseline]);

  async function checkMarket() {
    if(!token.trim()){setMessage("Ajoute l'adresse du token dans Configurer mon bot.");setBotState("stopped");return;}
    setLoading(true);
    try {
      const snap=await fetchDexScreenerToken(chain,token);
      setMarket(snap);setLastPrice(snap.priceUsd);
      const previous=baselineRef.current;
      if(botState!=="running"){setBaseline(snap.priceUsd);baselineRef.current=snap.priceUsd;setMessage("Marché connecté. Appuie sur « Lancer le bot » pour démarrer la simulation automatique.");return;}
      if(previous===null){setBaseline(snap.priceUsd);baselineRef.current=snap.priceUsd;setMessage("Marché connecté. Le bot attend un signal de marché.");return;}
      const p=portfolioRef.current;
      const lossLimit=Number(maxLoss)||0;
      const mtm=markToMarket(p,snap.priceUsd);
      const lossNow=Math.max(0,-mtm.totalPnlUsd/EUR_USD);
      let side:"buy"|"sell"|null=null;
      let amount=Number(orderSize)*EUR_USD;
      if(lossNow>=lossLimit && p.tokenQuantity>0){side="sell";amount=p.tokenQuantity*snap.priceUsd;}
      else if(p.tokenQuantity>0 && (snap.priceUsd>=p.averageEntryPriceUsd*1.01 || snap.priceUsd<=p.averageEntryPriceUsd*(1-Math.max(1,lossLimit)/1000))){side="sell";amount=p.tokenQuantity*snap.priceUsd;}
      else if(p.tokenQuantity===0 && spentRef.current+Number(orderSize)<=Number(budget) && snap.priceUsd>previous*1.003){side="buy";}
      if(side){
        const fill=executePaperOrder(p,{id:"auto-"+Date.now(),chain,tokenAddress:token.trim(),side,amountUsd:amount,referencePriceUsd:snap.priceUsd,feeBps:30,slippageBps:20,createdAt:new Date().toISOString()});
        if(fill.status==="filled"){setPortfolio(fill.portfolio);portfolioRef.current=fill.portfolio;setHistory(h=>[fill,...h].slice(0,12));if(side==="buy"){setSpent(v=>v+Number(orderSize));spentRef.current+=Number(orderSize);}setMessage(side==="buy"?"Achat simulé effectué selon le signal de marché.":"Vente simulée effectuée selon la stratégie ou la limite de risque.");}
        else setMessage(fill.reason||"Ordre simulé refusé.");
      } else setMessage("Marché actualisé. Aucun signal d'achat ou de vente.");
      setBaseline(snap.priceUsd);baselineRef.current=snap.priceUsd;
    } catch(e){setMessage(e instanceof Error?e.message:"Erreur de connexion au marché.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{if(botState!=="running")return;let busy=false;const id=window.setInterval(async()=>{if(busy)return;busy=true;try{await checkMarket()}finally{busy=false}},15000);return()=>window.clearInterval(id)},[botState,chain,token,budget,orderSize,maxLoss]);
  function start(){if(!token.trim()){setShowConfig(true);setMessage("Renseigne d'abord l'adresse du token.");return;}setBotState("running");setMessage("Bot lancé en simulation. Vérification du marché toutes les 15 secondes.");void checkMarket();}
  function stop(){setBotState("stopped");setMessage("Bot arrêté. Ton portefeuille simulé est conservé.");}
  function save(){setSaved(true);setShowConfig(false);setMessage("Configuration enregistrée.");}
  const mtm=markToMarket(portfolio,lastPrice??0);
  const volume=portfolio.executedVolumeUsd/EUR_USD;
  const pnl=mtm.totalPnlUsd/EUR_USD;
  const buys=history.filter(x=>x.status==="filled"&&x.order.side==="buy").length;
  const sells=history.filter(x=>x.status==="filled"&&x.order.side==="sell").length;
  return <div className="simple-app"><header className="simple-header"><div className="simple-brand"><span><Activity size={21}/></span><div><b>MARKET ENGINE</b><small>BOT DE TRADING</small></div></div><span className="simple-mode"><i/> SIMULATION</span></header>
    <main className="simple-main"><div className="simple-intro"><p>TON BOT, EN TOUTE SIMPLICITÉ</p><h1>Bonjour 👋</h1><span>Configure ton token, puis lance la simulation.</span></div>
      <section className="simple-status"><div><small>ÉTAT DU BOT</small><b className={botState}>{labels[botState]}</b></div><span className={botState==="running"?"simple-live":""}/></section>
      <section className="simple-controls"><button className="simple-start" onClick={start} disabled={loading}><Play size={19} fill="currentColor"/> Lancer le bot</button><div><button onClick={()=>{setBotState("paused");setMessage("Bot en pause. Aucune nouvelle opération ne sera simulée.");}} disabled={botState!=="running"}><Pause size={17}/> Pause</button><button onClick={stop} disabled={botState==="stopped"}><Square size={16}/> Arrêter</button></div><button className="simple-config" onClick={()=>setShowConfig(true)}><Settings size={18}/> Configurer mon bot <span>›</span></button></section>
      <section className="simple-card"><div className="simple-card-head"><h2>Mon portefeuille simulé</h2><span><ShieldCheck size={14}/> Sans argent réel</span></div><div className="simple-balance"><small>Solde disponible</small><strong>{euro(portfolio.cashUsd/EUR_USD)}</strong></div><div className="simple-metrics"><div><small>Volume simulé</small><b>{euro(volume)}</b></div><div><small>Gains / pertes</small><b className={pnl>=0?"gain":"loss"}>{pnl>=0?"+":""}{euro(pnl)}</b></div><div><small>Achats</small><b>{buys}</b></div><div><small>Ventes</small><b>{sells}</b></div></div></section>
      <section className="simple-card"><div className="simple-card-head"><h2>Marché du token</h2><button className="simple-refresh" onClick={()=>void checkMarket()} disabled={loading}><RefreshCw size={14}/> {loading?"Chargement":"Actualiser"}</button></div>{market?<div className="simple-market"><div><small>Prix actuel</small><b>{market.priceUsd.toPrecision(6)} $</b></div><div><small>Liquidité</small><b>{euro(market.liquidityUsd/EUR_USD)}</b></div><div><small>DEX</small><b>{market.venue}</b></div></div>:<p className="simple-hint">Aucune donnée chargée. Configure ton token puis actualise le marché.</p>}<p className="simple-message">{message}</p></section>
      <section className="simple-card"><div className="simple-card-head"><h2>Dernières opérations</h2><span>{history.length}</span></div>{history.length===0?<p className="simple-hint">Aucune opération pour le moment.</p>:history.slice(0,5).map((f,i)=><div className="simple-history" key={f.order.id+i}><b className={f.order.side}>{f.order.side==="buy"?"Achat":"Vente"}</b><span>{f.status==="filled"?"Simulation exécutée":f.reason}</span><small>{new Date(f.order.createdAt).toLocaleTimeString("fr-FR")}</small></div>)}</section>
      <p className="simple-footnote">Le bot utilise les prix publics DexScreener et simule des décisions d'achat/vente. Aucun ordre réel n'est envoyé. Les performances simulées ne garantissent aucun résultat réel.</p>
    </main>
    {showConfig&&<div className="simple-overlay" onClick={()=>setShowConfig(false)}><div className="simple-modal" onClick={e=>e.stopPropagation()}><div className="simple-modal-head"><h2>Configurer mon bot</h2><button onClick={()=>setShowConfig(false)}>✕</button></div><label>Réseau<select value={chain} onChange={e=>{setChain(e.target.value as ChainId);setMarket(null)}}><option value="solana">Solana</option><option value="ethereum">Ethereum</option><option value="base">Base</option><option value="bnb">BNB Chain</option></select></label><label>Adresse du token<input value={token} onChange={e=>setToken(e.target.value)} placeholder="Colle l'adresse du token"/></label><label>Budget total (€)<input type="number" min="1" value={budget} onChange={e=>setBudget(e.target.value)}/></label><label>Montant par transaction (€)<input type="number" min="1" value={orderSize} onChange={e=>setOrderSize(e.target.value)}/></label><label>Perte maximale (€)<input type="number" min="1" value={maxLoss} onChange={e=>setMaxLoss(e.target.value)}/></label><button className="simple-save" onClick={save} disabled={!token.trim()||Number(budget)<=0||Number(orderSize)<=0||Number(maxLoss)<=0}>Enregistrer</button></div></div>}
  </div>;
}