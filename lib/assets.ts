export type AssetType = "stock" | "crypto";

export interface Asset {
  symbol: string;
  name: string;
  type: AssetType;
  /** Starting price for the demo market feed (USD). */
  basePrice: number;
}

export const ASSETS: readonly Asset[] = [
  { symbol: "AAPL", name: "Apple", type: "stock", basePrice: 230 },
  { symbol: "MSFT", name: "Microsoft", type: "stock", basePrice: 430 },
  { symbol: "NVDA", name: "NVIDIA", type: "stock", basePrice: 140 },
  { symbol: "AMZN", name: "Amazon", type: "stock", basePrice: 200 },
  { symbol: "TSLA", name: "Tesla", type: "stock", basePrice: 250 },
  { symbol: "BTC", name: "Bitcoin", type: "crypto", basePrice: 95000 },
  { symbol: "ETH", name: "Ethereum", type: "crypto", basePrice: 3400 },
  { symbol: "SOL", name: "Solana", type: "crypto", basePrice: 190 },
];

const BY_SYMBOL = new Map(ASSETS.map((a) => [a.symbol, a]));

export function getAsset(symbol: string): Asset | undefined {
  return BY_SYMBOL.get(symbol.toUpperCase());
}

export const SYMBOLS = ASSETS.map((a) => a.symbol);
