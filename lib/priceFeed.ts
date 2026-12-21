import { createMarket, type Market, type Prices } from "./market.ts";

/**
 * One shared market per server process, ticking every TICK_MS.
 * Subscribers (SSE connections) get every new set of prices.
 */
export const TICK_MS = 2000;

type Listener = (prices: Prices) => void;

interface Feed {
  market: Market;
  listeners: Set<Listener>;
  timer: ReturnType<typeof setInterval> | null;
}

const g = globalThis as unknown as { __priceFeed?: Feed };

function feed(): Feed {
  if (!g.__priceFeed) {
    g.__priceFeed = { market: createMarket(), listeners: new Set(), timer: null };
  }
  return g.__priceFeed;
}

export function currentPrices(): Prices {
  return feed().market.snapshot();
}

export function subscribe(listener: Listener): () => void {
  const f = feed();
  f.listeners.add(listener);
  if (!f.timer) {
    f.timer = setInterval(() => {
      const prices = f.market.tick();
      for (const l of f.listeners) l(prices);
    }, TICK_MS);
  }
  return () => {
    f.listeners.delete(listener);
    if (f.listeners.size === 0 && f.timer) {
      clearInterval(f.timer); // stop ticking when nobody is watching
      f.timer = null;
    }
  };
}
