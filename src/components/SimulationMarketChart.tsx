import { useEffect, useRef, useState } from "react";
import { CandlestickSeries, HistogramSeries, LineSeries, createChart, createSeriesMarkers, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import type { ChainId } from "../domain/market";

type Tx = { id:number; timestamp:number; wallet:string; side:"buy"|"sell"; amount:number; fee:number };
type Candle = { time:UTCTimestamp; open:number; high:number; low:number; close:number; volume:number };
type Props = { chain:ChainId; pairAddress:string|null; marketPriceUsd:number|null; liquidityUsd:number|null; txs:Tx[] };

const network:Record<ChainId,string>={solana:"solana",ethereum:"eth",base:"base",bnb:"bsc"};

export default function SimulationMarketChart({chain,pairAddress,marketPriceUsd,liquidityUsd,txs}:Props){
 const host=useRef<HTMLDivElement|null>(null);
 const chartRef=useRef<IChartApi|null>(null);
 const candlesSeries=useRef<ISeriesApi<"Candlestick">|null>(null);
 const simulationSeries=useRef<ISeriesApi<"Line">|null>(null);
 const volumeSeries=useRef<ISeriesApi<"Histogram">|null>(null);
 const markersRef=useRef<ReturnType<typeof createSeriesMarkers>|null>(null);
 const baseCandles=useRef<Candle[]>([]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 const [sourceTime,setSourceTime]=useState("");

 useEffect(()=>{
  if(!host.current)return;
  const chart=createChart(host.current,{width:host.current.clientWidth,height:360,layout:{background:{color:"#0c121a"},textColor:"#9aa8b8"},grid:{vertLines:{color:"#1b2632"},horzLines:{color:"#1b2632"}},rightPriceScale:{borderColor:"#263443"},timeScale:{borderColor:"#263443",timeVisible:true,secondsVisible:false},crosshair:{vertLine:{color:"#52647a"},horzLine:{color:"#52647a"}}});
  chartRef.current=chart;
  candlesSeries.current=chart.addSeries(CandlestickSeries,{upColor:"#42bd91",downColor:"#e17b83",borderVisible:false,wickUpColor:"#42bd91",wickDownColor:"#e17b83"});
  simulationSeries.current=chart.addSeries(LineSeries,{color:"#a6b6ff",lineWidth:3,priceLineVisible:false,lastValueVisible:true,title:"Simulation"});
  markersRef.current=createSeriesMarkers(simulationSeries.current,[]);
  volumeSeries.current=chart.addSeries(HistogramSeries,{priceScaleId:"volume",priceLineVisible:false,lastValueVisible:false,base:0});
  chart.priceScale("volume").applyOptions({scaleMargins:{top:0.82,bottom:0},visible:false});
  const observer=new ResizeObserver(entries=>{const width=entries[0]?.contentRect.width;if(width)chart.applyOptions({width});});
  observer.observe(host.current);
  return()=>{observer.disconnect();chart.remove();chartRef.current=null;markersRef.current=null;};
 },[]);

 useEffect(()=>{
  let cancelled=false;
  async function load(){
   if(!pairAddress){baseCandles.current=[];candlesSeries.current?.setData([]);setError("");return;}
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
    candlesSeries.current?.setData(parsed);
    chartRef.current?.timeScale().fitContent();
    setSourceTime(new Date(Number(parsed[parsed.length-1].time)*1000).toLocaleTimeString("fr-FR"));
   }catch(e){if(!cancelled){setError(e instanceof Error?e.message:"Impossible de charger les bougies réelles.");baseCandles.current=[];candlesSeries.current?.setData([]);}}
   finally{if(!cancelled)setLoading(false);}
  }
  void load();
  return()=>{cancelled=true;};
 },[chain,pairAddress]);

 useEffect(()=>{
  const base=baseCandles.current;
  if(!base.length||!simulationSeries.current||!volumeSeries.current)return;
  const last=base[base.length-1];
  let imbalance=0;
  let previousTime=Number(last.time);
  const points:{time:UTCTimestamp;value:number}[]=[{time:last.time,value:marketPriceUsd&&marketPriceUsd>0?marketPriceUsd:last.close}];
  const bars:{time:UTCTimestamp;value:number;color:string}[]=[];
  const markers:{time:UTCTimestamp;position:"aboveBar"|"belowBar";color:string;shape:"arrowUp"|"arrowDown";text:string}[]=[];
  const ordered=[...txs].sort((a,b)=>a.timestamp-b.timestamp);
  for(const tx of ordered){
   imbalance+=tx.side==="buy"?tx.amount*1.08:-tx.amount*1.08;
   const impact=liquidityUsd&&liquidityUsd>0?Math.max(-0.08,Math.min(0.08,(imbalance/liquidityUsd)*0.1)):0;
   const price=(marketPriceUsd&&marketPriceUsd>0?marketPriceUsd:last.close)*(1+impact);
   const time=Math.max(previousTime+1,Math.floor(tx.timestamp/1000)) as UTCTimestamp;
   previousTime=time;
   points.push({time,value:price});
   bars.push({time,value:tx.amount,color:tx.side==="buy"?"rgba(66,189,145,.65)":"rgba(225,123,131,.65)"});
   markers.push({time,position:tx.side==="buy"?"belowBar":"aboveBar",color:tx.side==="buy"?"#42bd91":"#e17b83",shape:tx.side==="buy"?"arrowUp":"arrowDown",text:tx.side==="buy"?"Achat simulé":"Vente simulée"});
  }
  simulationSeries.current.setData(points);
  volumeSeries.current.setData(bars);
  const markerApi=createSeriesMarkers(candlesSeries.current!,[]);
  markerApi.setMarkers(markers);
  if(ordered.length)chartRef.current?.timeScale().scrollToRealTime();
 },[txs,marketPriceUsd,liquidityUsd]);

 return <div className="vs-combined-chart">
  <div className="vs-combined-legend"><span><i className="real"/> Chandeliers réels</span><span><i className="sim"/> Prix simulé</span><span><i className="buy"/> Achats virtuels</span><span><i className="sell"/> Ventes virtuelles</span></div>
  <div ref={host} className="vs-chart-host"/>
  <div className="vs-chart-status">{loading?"Chargement des bougies réelles…":error?error:pairAddress?`Données GeckoTerminal · dernière bougie ${sourceTime}`:"Saisis un token pour charger le graphique."}</div>
  <p className="vs-chart-disclaimer">Les chandeliers représentent l’historique réel. La ligne bleue et les marqueurs sont calculés par le simulateur : ils ne modifient pas le marché. L’impact de prix est une estimation pédagogique, pas une prévision.</p>
 </div>;
}
