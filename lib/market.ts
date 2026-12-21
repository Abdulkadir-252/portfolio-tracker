/**
 * Demo market-data feed: a seeded random walk per asset.
 *
 * It implements the same shape a real provider would (snapshot + tick), so swapping in
 * a live API (e.g. a broker or exchange WebSocket) only means replacing this module.
 */
import { ASSETS, type AssetType } from "./assets.ts";

export type Prices = Record<string, number>;

/** Small, fast, deterministic PRNG (mulberry32) so tests are repeatable. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VOLATILITY: Record<AssetType, number> = { stock: 0.002, crypto: 0.005 }; // per tick

export interface Market {
  snapshot(): Prices;
  tick(): Prices;
}

export function createMarket(seed = Date.now()): Market {
  const random = seededRandom(seed);
  const prices: Prices = Object.fromEntries(ASSETS.map((a) => [a.symbol, a.basePrice]));
  const types = Object.fromEntries(ASSETS.map((a) => [a.symbol, a.type])) as Record<string, AssetType>;

  return {
    snapshot: () => ({ ...prices }),
    tick() {
      for (const symbol of Object.keys(prices)) {
        const shock = (random() * 2 - 1) * VOLATILITY[types[symbol]];
        const next = prices[symbol] * (1 + shock);
        prices[symbol] = Math.max(0.01, Math.round(next * 100) / 100);
      }
      return { ...prices };
    },
  };
}
