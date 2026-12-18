import { useMemo, useState } from "react";
import PaperTradingLab from "./PaperTradingLab";
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, Bell, Boxes,
  ChevronDown, CircleHelp, Clock3, Coins, Cpu, ExternalLink, Gauge,
  Layers3, Menu, Pause, Play, Radio, RefreshCw, Settings2,
  ShieldCheck, SlidersHorizontal, Sparkles, X, Zap
} from "lucide-react";

type Venue = { name: string; chain: string; status: "Demo" | "Prévu"; symbol: string };
const venues: Venue[] = [
  { name: "Pump.fun", chain: "Solana", status: "Demo", symbol: "P" },
  { name: "PumpSwap", chain: "Solana", status: "Prévu", symbol: "S" },
  { name: "Raydium", chain: "Solana", status: "Prévu", symbol: "R" },
  { name: "Uniswap", chain: "Ethereum", status: "Prévu", symbol: "U" },
  { name: "Aerodrome", chain: "Base", status: "Prévu", symbol: "A" },
  { name: "PancakeSwap", chain: "BNB Chain", status: "Prévu", symbol: "P" }
];

const initialBars = [28, 38, 31, 48, 42, 57, 46, 52, 39, 62, 54, 68, 51, 74, 63, 81, 69, 58, 76, 88, 72, 83, 66, 91, 77, 85, 71, 96, 82, 89];

function App() {
  const [active, setActive] = useState("Vue d'ensemble");
  const [running, setRunning] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [spread, setSpread] = useState(35);
  const [orderSize, setOrderSize] = useState(25);
  const [maxInventory, setMaxInventory] = useState(500);
  const [duration, setDuration] = useState("30 min");
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState("");
  const [tick, setTick] = useState(0);

  const bars = useMemo(() => initialBars.map((v, i) => Math.max(12, v + (tick ? Math.sin(i * 2 + tick) * 7 : 0))), [tick]);
  const nav = [
    { label: "Vue d'ensemble", icon: Gauge },
    { label: "Marchés", icon: BarChart3 },
    { label: "Laboratoire", icon: Cpu },
    { label: "Analyse du volume", icon: Activity },
    { label: "Réseaux & DEX", icon: Layers3 }
  ];

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };

  const startSimulation = () => {
    setRunning(v => !v);
    if (!running) notify("Simulation démarrée — données fictives");
    else notify("Simulation mise en pause");
  };

  const title = active === "Vue d'ensemble" ? "Vue d'ensemble" : active;
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Activity size={19} strokeWidth={2.5} /></div>
          <div><div className="brand-name">MARKET<span>ENGINE</span></div><div className="brand-caption">MULTI-CHAIN TERMINAL</div></div>
          <button className="icon-btn mobile-close" onClick={() => setMobileMenu(false)} aria-label="Fermer"><X size={18}/></button>
        </div>
        <div className="workspace-label">ESPACE DE TRAVAIL</div>
        <div className="workspace"><div className="workspace-icon"><Boxes size={17}/></div><div><b>Market Lab</b><small>Environnement simulation</small></div><ChevronDown size={15}/></div>
        <div className="nav-label">PLATEFORME</div>
        <nav className="nav-list">
          {nav.map(item => { const Icon = item.icon; return <button key={item.label} className={`nav-item ${active === item.label ? "selected" : ""}`} onClick={() => {setActive(item.label);setMobileMenu(false);}}><Icon size={17}/><span>{item.label}</span>{item.label === "Laboratoire" && <span className="nav-tag">BETA</span>}</button>; })}
        </nav>
        <div className="sidebar-bottom">
          <div className="mode-card"><div className="mode-head"><span className="live-dot"/><b>MODE SIMULATION</b></div><p>Aucune transaction réelle. Aucun portefeuille connecté.</p><div className="mode-foot"><ShieldCheck size={14}/> Environnement isolé</div></div>
          <button className="nav-item" onClick={() => setShowSettings(true)}><Settings2 size={17}/><span>Paramètres</span></button>
          <div className="profile"><div className="avatar">ME</div><div><b>Market Engine</b><small>Plan local · Démo</small></div><CircleHelp size={17}/></div>
        </div>
      </aside>

      {mobileMenu && <div className="scrim" onClick={() => setMobileMenu(false)} />}
      <main className="main">
        <header className="topbar">
          <div className="top-left"><button className="icon-btn menu-toggle" onClick={() => setMobileMenu(true)} aria-label="Menu"><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <b>{title}</b></div></div>
          <div className="top-actions"><div className="environment-pill"><span/> SIMULATION</div><button className="icon-btn" onClick={() => notify("Aucune notification pour le moment")} aria-label="Notifications"><Bell size={18}/></button><div className="top-avatar">ME</div></div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div><div className="eyebrow"><span className="eyebrow-line"/> MARKET INTELLIGENCE</div><h1>{title}</h1><p className="subtitle">Pilotez vos stratégies et observez les marchés depuis un seul terminal.</p></div>
            <div className="heading-actions"><span className="demo-label"><span/> DONNÉES DE DÉMONSTRATION</span><button className="secondary-btn" onClick={() => setShowSettings(true)}><SlidersHorizontal size={15}/> Configurer</button></div>
          </div>

          <section className="notice"><div className="notice-icon"><ShieldCheck size={18}/></div><div><b>Environnement de simulation uniquement</b><p>Les chiffres, ordres et résultats affichés sont fictifs. Aucun volume artificiel n'est envoyé sur les marchés et aucune transaction réelle n'est exécutée.</p></div><button onClick={() => notify("Les connexions réelles ne sont pas activées dans cette version.")}>En savoir plus <ExternalLink size={13}/></button></section>

          <div className="section-row"><div className="section-title">APERÇU DU MARCHÉ <span className="subtle-dot">·</span> <span className="muted">TEMPS SIMULÉ</span></div><div className="time-select"><Clock3 size={14}/><span>Dernières 24 h</span><ChevronDown size={14}/></div></div>
          <section className="stats-grid">
            <StatCard label="Volume observé" value="$2.84M" change="+12.8%" positive detail="sur les marchés suivis" icon={<BarChart3 size={17}/>} />
            <StatCard label="Marchés surveillés" value="06" change="2 réseaux" positive detail="venues de démonstration" icon={<Radio size={17}/>} />
            <StatCard label="P&L simulé" value="+$128.40" change="+2.4%" positive detail="scénario de démonstration" icon={<Coins size={17}/>} />
            <StatCard label="Risque estimé" value="Faible" change="Dans les limites" positive detail="selon les paramètres actuels" icon={<ShieldCheck size={17}/>} />
          </section>

          <div className="dashboard-grid">
            <section className="panel market-panel">
              <div className="panel-header"><div><h2>Activité du marché</h2><p>Volume agrégé simulé · USD</p></div><button className="quiet-btn" onClick={() => setTick(t => t + 1)}><RefreshCw size={14}/> Actualiser</button></div>
              <div className="chart-summary"><div><strong>$2,842,190</strong><span className="positive"><ArrowUpRight size={14}/> 12.8%</span></div><span className="chart-caption">Volume indicatif sur 24 heures</span></div>
              <div className="chart"><div className="chart-y"><span>$160k</span><span>$120k</span><span>$80k</span><span>$40k</span><span>$0</span></div><div className="chart-area"><div className="grid-lines"><i/><i/><i/><i/><i/></div><div className="bars">{bars.map((v,i)=><div key={i} className="bar-wrap"><div className="bar" style={{height:`${v}%`}}/></div>)}</div><div className="chart-x"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>Maintenant</span></div></div></div>
              <div className="chart-legend"><span><i className="legend-dot"/> Volume agrégé</span><span className="chart-demo">VISUALISATION FICTIVE</span></div>
            </section>

            <section className="panel simulation-panel">
              <div className="panel-header"><div><h2>Simulation rapide</h2><p>Testez une configuration de stratégie</p></div><div className="spark-icon"><Sparkles size={16}/></div></div>
              <div className="sim-status"><span className={running ? "status-pulse active" : "status-pulse"}/><b>{running ? "Simulation en cours" : "En attente"}</b><span>·</span><small>{running ? "Scénario actif" : "Prêt à lancer"}</small></div>
              <div className="sim-field"><div className="field-head"><label>Écart de cotation</label><b>{spread} <small>bps</small></b></div><input type="range" min="5" max="150" value={spread} onChange={e => setSpread(+e.target.value)}/><div className="range-labels"><span>5 bps</span><span>150 bps</span></div></div>
              <div className="sim-field"><div className="field-head"><label>Taille d'ordre simulée</label><b>{orderSize} <small>USD</small></b></div><input type="range" min="5" max="250" step="5" value={orderSize} onChange={e => setOrderSize(+e.target.value)}/><div className="range-labels"><span>$5</span><span>$250</span></div></div>
              <div className="sim-field"><div className="field-head"><label>Inventaire maximum</label><b>{maxInventory} <small>USD</small></b></div><input type="range" min="100" max="2500" step="50" value={maxInventory} onChange={e => setMaxInventory(+e.target.value)}/><div className="range-labels"><span>$100</span><span>$2,500</span></div></div>
              <div className="sim-bottom"><div><span>Durée du scénario</span><select value={duration} onChange={e => setDuration(e.target.value)}><option>5 min</option><option>15 min</option><option>30 min</option><option>1 heure</option><option>4 heures</option></select></div><button className={running ? "stop-btn" : "run-btn"} onClick={startSimulation}>{running ? <><Pause size={15}/> Mettre en pause</> : <><Play size={15} fill="currentColor"/> Lancer la simulation</>}</button></div>
            </section>
          </div>

          <PaperTradingLab />

          <div className="lower-grid">
            <section className="panel venues-panel"><div className="panel-header"><div><h2>Réseaux & plateformes</h2><p>État des connecteurs de démonstration</p></div><button className="text-link" onClick={() => setActive("Réseaux & DEX")}>Tout voir <ArrowUpRight size={14}/></button></div><div className="venue-list">{venues.slice(0,5).map((v,i)=><div className="venue-row" key={v.name}><div className={`venue-logo logo-${i}`}>{v.symbol}</div><div className="venue-name"><b>{v.name}</b><small>{v.chain}</small></div><span className={v.status === "Demo" ? "state-demo" : "state-planned"}>{v.status === "Demo" ? "Données démo" : "Planifié"}</span><ChevronDown size={14} className="venue-chevron"/></div>)}</div></section>
            <section className="panel activity-panel"><div className="panel-header"><div><h2>Journal d'activité</h2><p>Événements de cette session</p></div><span className="activity-count">03 ÉVÉNEMENTS</span></div><div className="activity-list"><ActivityItem icon={<Zap size={15}/>} title="Moteur de simulation initialisé" desc="Environnement local prêt" time="À l'ouverture" tone="blue"/><ActivityItem icon={<ShieldCheck size={15}/>} title="Contrôles de risque activés" desc="Limites de simulation chargées" time="À l'ouverture" tone="green"/><ActivityItem icon={<Radio size={15}/>} title="Sources de marché en mode démo" desc="Aucune API externe connectée" time="À l'ouverture" tone="purple"/></div><div className="activity-foot"><span className="live-dot"/> Système opérationnel <span>·</span> Version 0.1.0</div></section>
          </div>
          <footer><span>MARKET ENGINE <b>0.1.0</b></span><span>Conçu pour l'analyse et la simulation responsable.</span><span>Simulation uniquement <ShieldCheck size={13}/></span></footer>
        </div>
      </main>

      {showSettings && <div className="modal-backdrop" onClick={() => setShowSettings(false)}><div className="settings-modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">CONFIGURATION</span><h2>Paramètres du moteur</h2></div><button className="icon-btn" onClick={() => setShowSettings(false)}><X size={18}/></button></div><div className="setting-row"><div><b>Mode d'exécution</b><small>Les ordres restent simulés localement.</small></div><span className="setting-value">Simulation</span></div><div className="setting-row"><div><b>Sources de données</b><small>Jeu de données de démonstration.</small></div><span className="setting-value">Fictives</span></div><div className="setting-row"><div><b>Signatures et portefeuilles</b><small>Aucune clé privée n'est demandée ou stockée.</small></div><span className="setting-value safe">Désactivés</span></div><button className="run-btn full-btn" onClick={() => setShowSettings(false)}>Terminé</button></div></div>}
      {toast && <div className="toast"><span className="live-dot"/>{toast}</div>}
    </div>
  );
}

function StatCard({label,value,change,positive,detail,icon}:{label:string;value:string;change:string;positive:boolean;detail:string;icon:React.ReactNode}) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className="stat-icon">{icon}</div></div><div className="stat-value">{value}</div><div className="stat-bottom"><span className={positive ? "positive" : "negative"}>{positive ? <ArrowUpRight size={13}/> : <ArrowDownRight size={13}/>} {change}</span><small>{detail}</small></div></div>;
}
function ActivityItem({icon,title,desc,time,tone}:{icon:React.ReactNode;title:string;desc:string;time:string;tone:string}) {
  return <div className="activity-item"><div className={`activity-icon ${tone}`}>{icon}</div><div className="activity-copy"><b>{title}</b><small>{desc}</small></div><span>{time}</span></div>;
}
export default App;