import type { ChainId, MarketSnapshot, VenueId } from "../domain/market";

type DexPair = {
  chainId?: string;
  dexId?: string;
  pairAddress?: string;
  baseToken?: { address?: string; name?: string; symbol?: string };
  quoteToken?: { symbol?: string };
  priceUsd?: string;
  volume?: { h24?: number };
  liquidity?: { usd?: number };
  priceChange?: { h24?: number };
  url?: string;
};

type DexResponse = { pairs?: DexPair[] | null };

const chainIds: Record<ChainId, string> = {
  solana: "solana",
  ethereum: "ethereum",
  base: "base",
  bnb: "bsc"
};

function venueForDex(dexId: string | undefined, chain: ChainId): VenueId {
  const id = (dexId ?? "").toLowerCase();
  if (id.includes("pump")) return "pumpfun";
  if (id.includes("raydium")) return "raydium";
  if (id.includes("aerodrome")) return "aerodrome";
  if (id.includes("pancake")) return "pancakeswap";
  return chain === "solana" ? "raydium" : "uniswap";
}

export async function fetchDexScreenerToken(
  chain: ChainId,
  tokenAddress: string,
  signal?: AbortSignal
): Promise<MarketSnapshot> {
  const address = tokenAddress.trim();
  if (!address || address === "DEMO_TOKEN") {
    throw new Error("Saisis une véritable adresse de token pour charger le marché.");
  }

  const response = await fetch(
    `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(address)}`,
    { signal, headers: { Accept: "application/json" } }
  );
  if (!response.ok) {
    throw new Error(`Source marché indisponible (HTTP ${response.status}).`);
  }

  const payload = await response.json() as DexResponse;
  const expectedChain = chainIds[chain];
  const candidates = (payload.pairs ?? []).filter(pair =>
    pair.chainId === expectedChain &&
    Number.isFinite(Number(pair.priceUsd)) &&
    Number(pair.priceUsd) > 0
  );

  if (candidates.length === 0) {
    throw new Error("Aucune paire exploitable trouvée pour ce token sur ce réseau.");
  }

  candidates.sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0));
  const pair = candidates[0];
  return {
    chain,
    venue: venueForDex(pair.dexId, chain),
    pair: pair.pairAddress ?? address,
    priceUsd: Number(pair.priceUsd),
    volume24hUsd: pair.volume?.h24 ?? 0,
    liquidityUsd: pair.liquidity?.usd ?? 0,
    observedAt: new Date().toISOString(),
    dataMode: "live-readonly"
  };
}
