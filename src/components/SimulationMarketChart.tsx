import { useEffect, useRef, useState } from "react";
import { CandlestickSeries, HistogramSeries, createChart, createSeriesMarkers, type IChartApi, type ISeriesApi, type Time, type UTCTimestamp } from "lightweight-charts";
import type { ChainId } from "../domain/market";

type Tx = { id:number; timestamp:number; wallet:string; side:"buy"|"sell"; amount:number; fee:number };
type Candle = { time:UTCTimestamp; open:number; high:number; low:number; close:number; volume:number };
type Props = { chain:ChainId; pairAddress:string|null; marketPriceUsd:number|null; liquidityUsd:number|null; txs:Tx[] };

const network:Record<ChainId,string>={solana:"solana",ethereum:"eth",base:"base",bnb:"bsc"};

export default function SimulationMarketChart({chain,pairAddress,marketPriceUsd,liquidityUsd,txs}:Props){
 const host=useRef<HTMLDivElement|null>(null);
 const chartRef=useRef<IChartApi|null>(null);
 const realCandles=useRef<ISeriesApi<"Candlestick">|null>(null);
 const simulatedCandles=useRef<ISeriesApi<"Candlestick">|null>(null);
 const volumeSeries=useRef<ISeriesApi<"Histogram">|null>(null);
 const markersRef=useRef<ReturnType<typeof createSeriesMarkers<Time>>|null>(null);
 const baseCandles=useRef<Candle[]>([]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 const [sourceTime,setSourceTime]=useState("");

 useEffect(()=>{
  if(!host.current)return;
  const chart=createChart(host.current,{width:host.current.clientWidth,height:360,layout:{background:{color:"#0c121a"},textColor:"#9aa8b8"},grid:{vertLines:{color:"#1b2632"},horzLines:{color:"#1b2632"}},rightPriceScale:{borderColor:"#263443"},timeScale:{borderColor:"#263443",timeVisible:true,secondsVisible:false},crosshair:{vertLine:{color:"#52647a"},horzLine:{color:"#52647a"}}});
  chartRef.current=chart;
  realCandles.current=chart.addSeries(CandlestickSeries,{upColor:"#42bd91",downColor:"#e17b83",borderVisible:false,wickUpColor:"#42bd91",wickDownColor:"#e17b83",title:"Marché réel"});
  simulatedCandles.current=chart.addSeries(CandlestickSeries,{upColor:"#42bd91",downColor:"#e17b83",borderVisible:false,wickUpColor:"#42bd91",wickDownColor:"#e17b83",title:"Simulation"});
  markersRef.current=createSeriesMarkers(simulatedCandles.current,[]);
  volumeSeries.current=chart.addSeries(HistogramSeries,{priceScaleId:"volume",priceLineVisible:false,lastValueVisible:false,base:0});
  chart.priceScale("volume").applyOptions({scaleMargins:{top:0.82,bottom:0},visible:false});
  const observer=new ResizeObserver(entries=>{const width=entries[0]?.contentRect.width;if(width)chart.applyOptions({width});});
  observer.observe(host.current);
  return()=>{observer.disconnect();chart.remove();chartRef.current=null;markersRef.current=null;};
 },[]);

 useEffect(()=>{
  let cancelled=false;
  async function load(){
   if(!pairAddress){baseCandles.current=[];realCandles.current?.setData([]);volumeSeries.current?.setData([]);simulatedCandles.current?.setData([]);setError("");return;}
   setLoading(true);setError("");
   try{
    const url=`https://api.geckoterminal.com/api/v2/networks/${network[chain]}/pools/${encodeURIComponent(pairAddress)}/ohlcv/minute?aggregate=1&limit=120&currency=usd`;
    const response=await fetch(url,{headers:{Accept:"application/json;version=20230302"}});
    if(!response.ok)throw new Error(`Historique indisponible (HTTP ${response.status}).`);
    const json=await response.json() as {data?:{attributes?:{ohlcv_list?:number[][]}}};
    const rows=json.data?.attributes?.ohlcv_list??[];
    const parsed=rows.filter(row=>row.length>=6&&row.slice(0,6).every(Number.isFinite)).map(row=>({time:row[0] as UTCTimestamp,open:row[1],high:row[2],low:row[3],close:row[4],volume:row[5]})).sort((a,b)=>Number(a.time)-Number(b.time));
    if(!parsed.length)throw new Error("Aucune bougie réelle disponible pour cette paire.");
    if(cancelled)return;
    baseCandles.current=parsed;
    realCandles.current?.setData(parsed);
    volumeSeries.current?.setData(parsed.map(c=>({time:c.time,value:c.volume,color:"rgba(126,145,166,.32)"})));
    chartRef.current?.timeScale().fitContent();
    setSourceTime(new Date(Number(parsed[parsed.length-1].time)*1000).toLocaleTimeString("fr-FR"));
   }catch(e){if(!cancelled){setError(e instanceof Error?e.message:"Impossible de charger les bougies réelles.");baseCandles.current=[];realCandles.current?.setData([]);}}
   finally{if(!cancelled)setLoading(false);}
  }
  void load();
  return()=>{cancelled=true;};
 },[chain,pairAddress]);

 useEffect(()=>{
  const base=baseCandles.current;
  if(!base.length||!simulatedCandles.current||!volumeSeries.current)return;
  const last=base[base.length-1];
  const startPrice=marketPriceUsd&&marketPriceUsd>0?marketPriceUsd:last.close;
  let previousClose=startPrice;
  let imbalance=0;
  const simulated:Candle[]=[];
  const volumeBars=base.map(c=>({time:c.time,value:c.volume,color:"rgba(126,145,166,.32)"}));
  const markers:{time:UTCTimestamp;position:"aboveBar"|"belowBar";color:string;shape:"arrowUp"|"arrowDown";text:string}[]=[];
  const ordered=[...txs].sort((a,b)=>a.timestamp-b.timestamp);
  ordered.forEach((tx,index)=>{
   imbalance+=tx.side==="buy"?tx.amount:-tx.amount;
   const impact=liquidityUsd&&liquidityUsd>0?Math.max(-0.08,Math.min(0.08,(imbalance/liquidityUsd)*0.1)):0;
   const target=Math.max(startPrice*0.00000001,startPrice*(1+impact));
   const open=previousClose;
   const close=target;
   const wick=Math.max(Math.abs(close-open)*0.22,close*0.0008);
   const time=(Number(last.time)+(index+1)*60) as UTCTimestamp;
   simulated.push({time,open,high:Math.max(open,close)+wick,low:Math.max(0,Math.min(open,close)-wick),close,volume:tx.amount});
   volumeBars.push({time,value:tx.amount,color:tx.side==="buy"?"rgba(66,189,145,.72)":"rgba(225,123,131,.72)"});
   markers.push({time,position:tx.side==="buy"?"belowBar":"aboveBar",color:tx.side==="buy"?"#42bd91":"#e17b83",shape:tx.side==="buy"?"arrowUp":"arrowDown",text:tx.side==="buy"?"Achat virtuel":"Vente virtuelle"});
   previousClose=close;
  });
  simulatedCandles.current.setData(simulated);
  volumeSeries.current.setData(volumeBars);
  markersRef.current?.setMarkers(markers);
  if(ordered.length)chartRef.current?.timeScale().scrollToRealTime();
 },[txs,marketPriceUsd,liquidityUsd]);

 return <div className="vs-combined-chart">
  <div className="vs-combined-legend"><span><i className="real"/> Historique réel</span><span><i className="sim"/> Bougies simulées</span><span><i className="buy"/> Achat virtuel</span><span><i className="sell"/> Vente virtuelle</span></div>
  <div ref={host} className="vs-chart-host"/>
  <div className="vs-chart-status">{loading?"Chargement des bougies réelles…":error?error:pairAddress?`Données GeckoTerminal · dernière bougie réelle ${sourceTime}`:"Saisis un token pour charger le graphique."}</div>
  <p className="vs-chart-disclaimer">À gauche : historique réel du token. Après le lancement : chaque transaction virtuelle ajoute une bougie verte ou rouge et une barre de volume simulée, à la suite de l’historique. La trajectoire est hypothétique et n’affecte ni le prix ni le volume publics.</p>
 </div>;
}
