import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, CircleAlert, RotateCcw, Wallet, Radio, RefreshCw } from "lucide-react";
import {
  EMPTY_PAPER_PORTFOLIO,
  executePaperOrder,
  markToMarket,
  type PaperFill,
  type PaperPortfolio,
  type PaperSide
} from "./engine/paper-broker";
import type { ChainId, MarketSnapshot } from "./domain/market";
import { fetchDexScreenerToken } from "./adapters/dexscreener";

const money = (value: number) => new Intl.NumberFormat("fr-FR", {
  style: "currency", currency: "USD", maximumFractionDigits: 2
}).format(value);

export default function PaperTradingLab() {
  const [chain, setChain] = useState<ChainId>("solana");
  const [tokenAddress, setTokenAddress] = useState("DEMO_TOKEN");
  const [price, setPrice] = useState("0.001");
  const [amount, setAmount] = useState("25");
  const [feeBps, setFeeBps] = useState("30");
  const [slippageBps, setSlippageBps] = useState("20");
  const [portfolio, setPortfolio] = useState<PaperPortfolio>(EMPTY_PAPER_PORTFOLIO);
  const [history, setHistory] = useState<PaperFill[]>([]);
  const [message, setMessage] = useState("Portefeuille papier prêt · aucun wallet connecté.");
  const [market, setMarket] = useState<MarketSnapshot | null>(null);
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketError, setMarketError] = useState("");

  const mark = useMemo(() => markToMarket(portfolio, Number(price) || 0), [portfolio, price]);

  async function loadMarket() {
    setMarketLoading(true);
    setMarketError("");
    try {
      const snapshot = await fetchDexScreenerToken(chain, tokenAddress);
      setMarket(snapshot);
      setPrice(String(snapshot.priceUsd));
      setMessage("Cours actualisé depuis DexScreener · les ordres restent simulés.");
    } catch (error) {
      setMarketError(error instanceof Error ? error.message : "Impossible de charger les données du marché.");
    } finally {
      setMarketLoading(false);
    }
  }

  function placeOrder(side: PaperSide) {
    const order = {
      id: `paper-${Date.now()}`,
      chain,
      tokenAddress: tokenAddress.trim(),
      side,
      amountUsd: Number(amount),
      referencePriceUsd: Number(price),
      feeBps: Number(feeBps),
      slippageBps: Number(slippageBps),
      createdAt: new Date().toISOString()
    };
    const fill = executePaperOrder(portfolio, order);
    if (fill.status === "filled") {
      setPortfolio(fill.portfolio);
      setMessage(`${side === "buy" ? "Achat" : "Vente"} simulé exécuté · ${fill.tokenQuantity.toFixed(4)} tokens`);
    } else {
      setMessage(fill.reason ?? "Ordre refusé.");
    }
    setHistory(current => [fill, ...current].slice(0, 8));
  }

  function reset() {
    setPortfolio(EMPTY_PAPER_PORTFOLIO);
    setHistory([]);
    setMessage("Simulation réinitialisée · capital papier : 1 000 $.");
  }

  return (
    <section className="panel paper-panel">
      <div className="panel-header">
        <div><h2>Laboratoire d'exécution papier</h2><p>Prix de marché réel en lecture seule · exécution simulée</p></div>
        <span className="paper-mode">PAPER TRADING</span>
      </div>
      <div className="paper-notice"><CircleAlert size={16}/> Les données de marché peuvent être réelles ; aucun ordre n'est envoyé à une blockchain.</div>
      <div className="paper-layout">
        <div className="paper-controls">
          <div className="paper-fields">
            <label>Réseau<select value={chain} onChange={e => { setChain(e.target.value as ChainId); setMarket(null); }}><option value="solana">Solana</option><option value="ethereum">Ethereum</option><option value="base">Base</option><option value="bnb">BNB Chain</option></select></label>
            <label>Adresse du token<input value={tokenAddress} onChange={e => setTokenAddress(e.target.value)} placeholder="Adresse du token"/></label>
            <label>Prix de référence (USD)<input type="number" min="0.000000001" step="any" value={price} onChange={e => setPrice(e.target.value)}/></label>
            <label>Montant de l'ordre (USD)<input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)}/></label>
            <label>Frais (bps)<input type="number" min="0" max="1000" value={feeBps} onChange={e => setFeeBps(e.target.value)}/></label>
            <label>Slippage (bps)<input type="number" min="0" max="2000" value={slippageBps} onChange={e => setSlippageBps(e.target.value)}/></label>
          </div>
          <div className="paper-actions">
            <button className="secondary-btn" onClick={loadMarket} disabled={marketLoading}><RefreshCw size={15}/> {marketLoading ? "Chargement…" : "Charger le marché réel"}</button>
            <button className="run-btn" onClick={() => placeOrder("buy")}><ArrowDownRight size={16}/> Simuler un achat</button>
            <button className="stop-btn" onClick={() => placeOrder("sell")}><ArrowUpRight size={16}/> Simuler une vente</button>
          </div>
          {marketError && <div className="paper-message negative">{marketError}</div>}
          {market && <div className="market-feed">
            <div className="market-feed-head"><span><Radio size={14}/> MARCHÉ CONNECTÉ · LECTURE SEULE</span><small>{new Date(market.observedAt).toLocaleTimeString("fr-FR")}</small></div>
            <div className="market-feed-grid">
              <div><small>Prix USD</small><b>{money(market.priceUsd)}</b></div>
              <div><small>Volume 24 h</small><b>{money(market.volume24hUsd)}</b></div>
              <div><small>Liquidité</small><b>{money(market.liquidityUsd)}</b></div>
              <div><small>DEX</small><b>{market.venue}</b></div>
            </div>
            <small className="market-source">Source : DexScreener · paire {market.pair}</small>
          </div>}
          <div className="paper-message">{message}</div>
        </div>
        <div className="paper-portfolio">
          <div className="paper-portfolio-head"><span><Wallet size={15}/> Portefeuille papier</span><button className="quiet-btn" onClick={reset}><RotateCcw size={13}/> Réinitialiser</button></div>
          <div className="paper-equity"><small>Valeur totale estimée</small><strong>{money(mark.equityUsd)}</strong><span className={mark.totalPnlUsd >= 0 ? "positive" : "negative"}>{mark.totalPnlUsd >= 0 ? "+" : ""}{money(mark.totalPnlUsd)} P&L total</span></div>
          <div className="paper-metrics">
            <div><small>Solde disponible</small><b>{money(portfolio.cashUsd)}</b></div>
            <div><small>Position token</small><b>{portfolio.tokenQuantity.toFixed(4)}</b></div>
            <div><small>Volume exécuté</small><b>{money(portfolio.executedVolumeUsd)}</b></div>
            <div><small>Frais cumulés</small><b>{money(portfolio.feesPaidUsd)}</b></div>
            <div><small>P&L réalisé</small><b>{money(portfolio.realizedPnlUsd)}</b></div>
            <div><small>P&L latent</small><b>{money(mark.unrealizedPnlUsd)}</b></div>
          </div>
        </div>
      </div>
      <div className="paper-history">
        <div className="paper-history-title">Derniers ordres <span>{history.length}</span></div>
        {history.length === 0 ? <p className="paper-empty">Aucune transaction simulée pour le moment.</p> : history.map(fill => (
          <div className="paper-trade" key={fill.order.id}>
            <span className={fill.order.side === "buy" ? "trade-buy" : "trade-sell"}>{fill.order.side === "buy" ? "ACHAT" : "VENTE"}</span>
            <b>{money(fill.order.amountUsd)}</b>
            <small>{fill.status === "filled" ? `Prix ${fill.fillPriceUsd.toPrecision(5)} · frais ${money(fill.feeUsd)}` : fill.reason}</small>
            <span className={fill.status === "filled" ? "trade-ok" : "trade-error"}>{fill.status === "filled" ? "Exécuté" : "Refusé"}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
