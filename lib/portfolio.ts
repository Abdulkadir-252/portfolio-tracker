/**
 * Portfolio maths (pure functions, no I/O) so it can run on the server, in the browser and in tests.
 *
 * Cost basis uses the average-cost method:
 *   BUY  → new average = (old cost + qty × price + fee) / new quantity
 *   SELL → realized P&L = qty × (price − average cost) − fee; the average cost does not change.
 */

export type TradeSide = "BUY" | "SELL";

export interface TradeInput {
  symbol: string;
  side: TradeSide;
  quantity: number;
  price: number;
  fee?: number;
  executedAt: Date | string;
}

export interface Holding {
  symbol: string;
  quantity: number;
  averageCost: number;
  costBasis: number;
  realizedPnl: number;
}

export interface ValuedHolding extends Holding {
  price: number;
  marketValue: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  weight: number;
}

export interface PortfolioSummary {
  holdings: ValuedHolding[];
  totalValue: number;
  totalCost: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  realizedPnl: number;
}

export class InsufficientQuantityError extends Error {
  symbol: string;
  available: number;
  requested: number;

  constructor(symbol: string, available: number, requested: number) {
    super(`Cannot sell ${requested} ${symbol}: only ${available} held`);
    this.name = "InsufficientQuantityError";
    this.symbol = symbol;
    this.available = available;
    this.requested = requested;
  }
}

const QTY_EPSILON = 1e-9;

/** Round to a fixed number of decimals, avoiding floating-point noise like 0.30000000000000004. */
export function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function time(t: TradeInput): number {
  return new Date(t.executedAt).getTime();
}

export function computeHoldings(trades: readonly TradeInput[]): Holding[] {
  const sorted = [...trades].sort((a, b) => time(a) - time(b));
  const positions = new Map<string, Holding>();

  for (const trade of sorted) {
    if (!(trade.quantity > 0) || !(trade.price >= 0)) {
      throw new RangeError(`Invalid trade for ${trade.symbol}: quantity must be > 0 and price >= 0`);
    }
    const fee = trade.fee ?? 0;
    const pos =
      positions.get(trade.symbol) ??
      { symbol: trade.symbol, quantity: 0, averageCost: 0, costBasis: 0, realizedPnl: 0 };

    if (trade.side === "BUY") {
      pos.costBasis += trade.quantity * trade.price + fee;
      pos.quantity += trade.quantity;
      pos.averageCost = pos.costBasis / pos.quantity;
    } else {
      if (trade.quantity > pos.quantity + QTY_EPSILON) {
        throw new InsufficientQuantityError(trade.symbol, round(pos.quantity, 8), trade.quantity);
      }
      pos.realizedPnl += trade.quantity * (trade.price - pos.averageCost) - fee;
      pos.quantity -= trade.quantity;
      pos.costBasis = pos.quantity * pos.averageCost;
      if (pos.quantity < QTY_EPSILON) {
        pos.quantity = 0;
        pos.costBasis = 0;
        pos.averageCost = 0;
      }
    }
    positions.set(trade.symbol, pos);
  }

  return [...positions.values()].map((p) => ({
    symbol: p.symbol,
    quantity: round(p.quantity, 8),
    averageCost: round(p.averageCost, 4),
    costBasis: round(p.costBasis, 2),
    realizedPnl: round(p.realizedPnl, 2),
  }));
}

export function valuePortfolio(
  holdings: readonly Holding[],
  prices: Readonly<Record<string, number>>,
): PortfolioSummary {
  const open = holdings.filter((h) => h.quantity > 0);
  const valued = open.map((h) => {
    const price = prices[h.symbol] ?? h.averageCost; // no quote yet: fall back to cost
    const marketValue = h.quantity * price;
    const unrealizedPnl = marketValue - h.costBasis;
    return {
      ...h,
      price,
      marketValue: round(marketValue, 2),
      unrealizedPnl: round(unrealizedPnl, 2),
      unrealizedPnlPct: h.costBasis > 0 ? round((unrealizedPnl / h.costBasis) * 100, 2) : 0,
      weight: 0,
    };
  });

  const totalValue = valued.reduce((sum, h) => sum + h.marketValue, 0);
  const totalCost = valued.reduce((sum, h) => sum + h.costBasis, 0);
  for (const h of valued) h.weight = totalValue > 0 ? round((h.marketValue / totalValue) * 100, 2) : 0;
  valued.sort((a, b) => b.marketValue - a.marketValue);

  const unrealizedPnl = totalValue - totalCost;
  return {
    holdings: valued,
    totalValue: round(totalValue, 2),
    totalCost: round(totalCost, 2),
    unrealizedPnl: round(unrealizedPnl, 2),
    unrealizedPnlPct: totalCost > 0 ? round((unrealizedPnl / totalCost) * 100, 2) : 0,
    realizedPnl: round(holdings.reduce((sum, h) => sum + h.realizedPnl, 0), 2),
  };
}

/** Would adding this trade make the history invalid (e.g. selling more than you own)? */
export function validateNewTrade(existing: readonly TradeInput[], next: TradeInput): string | null {
  try {
    computeHoldings([...existing, next]);
    return null;
  } catch (err) {
    if (err instanceof InsufficientQuantityError || err instanceof RangeError) return err.message;
    throw err;
  }
}
