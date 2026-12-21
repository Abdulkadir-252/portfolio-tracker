import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  computeHoldings,
  InsufficientQuantityError,
  round,
  validateNewTrade,
  valuePortfolio,
  type TradeInput,
} from "./portfolio.ts";

const t = (side: "BUY" | "SELL", quantity: number, price: number, day: number, fee = 0, symbol = "AAPL"): TradeInput => ({
  symbol,
  side,
  quantity,
  price,
  fee,
  executedAt: new Date(Date.UTC(2026, 0, day)),
});

describe("computeHoldings", () => {
  it("averages the cost of several buys, including fees", () => {
    const [h] = computeHoldings([t("BUY", 10, 100, 1, 5), t("BUY", 10, 120, 2, 5)]);
    assert.equal(h.quantity, 20);
    assert.equal(h.costBasis, 2210);
    assert.equal(h.averageCost, 110.5);
  });

  it("records realized profit on a sell and keeps the average cost", () => {
    const [h] = computeHoldings([t("BUY", 10, 100, 1), t("SELL", 4, 150, 2, 2)]);
    assert.equal(h.quantity, 6);
    assert.equal(h.averageCost, 100);
    assert.equal(h.realizedPnl, 198); // 4 × (150 − 100) − 2
    assert.equal(h.costBasis, 600);
  });

  it("orders trades by date, not by input order", () => {
    const [h] = computeHoldings([t("SELL", 5, 110, 2), t("BUY", 5, 100, 1)]);
    assert.equal(h.quantity, 0);
    assert.equal(h.realizedPnl, 50);
  });

  it("resets a fully closed position", () => {
    const [h] = computeHoldings([t("BUY", 0.1, 3, 1), t("BUY", 0.2, 3, 2), t("SELL", 0.3, 4, 3)]);
    assert.equal(h.quantity, 0);
    assert.equal(h.costBasis, 0);
    assert.equal(h.averageCost, 0);
  });

  it("refuses to sell more than you own", () => {
    assert.throws(() => computeHoldings([t("BUY", 1, 100, 1), t("SELL", 2, 100, 2)]), InsufficientQuantityError);
  });

  it("rejects zero or negative quantities", () => {
    assert.throws(() => computeHoldings([t("BUY", 0, 100, 1)]), RangeError);
    assert.throws(() => computeHoldings([t("BUY", -1, 100, 1)]), RangeError);
  });

  it("tracks each symbol separately", () => {
    const holdings = computeHoldings([t("BUY", 1, 100, 1), t("BUY", 2, 50, 1, 0, "BTC")]);
    assert.deepEqual(holdings.map((h) => h.symbol).sort(), ["AAPL", "BTC"]);
  });
});

describe("valuePortfolio", () => {
  const holdings = computeHoldings([t("BUY", 10, 100, 1), t("BUY", 1, 1000, 1, 0, "ETH")]);

  it("computes market value, P&L and weights", () => {
    const s = valuePortfolio(holdings, { AAPL: 110, ETH: 900 });
    assert.equal(s.totalValue, 2000);
    assert.equal(s.totalCost, 2000);
    assert.equal(s.unrealizedPnl, 0);
    const aapl = s.holdings.find((h) => h.symbol === "AAPL")!;
    assert.equal(aapl.unrealizedPnl, 100);
    assert.equal(aapl.unrealizedPnlPct, 10);
    assert.equal(aapl.weight, 55);
    assert.equal(round(s.holdings.reduce((sum, h) => sum + h.weight, 0)), 100);
  });

  it("sorts holdings by market value, biggest first", () => {
    const s = valuePortfolio(holdings, { AAPL: 10, ETH: 2000 });
    assert.deepEqual(s.holdings.map((h) => h.symbol), ["ETH", "AAPL"]);
  });

  it("uses cost as the price when there is no quote yet", () => {
    const s = valuePortfolio(holdings, {});
    assert.equal(s.unrealizedPnl, 0);
  });

  it("hides closed positions but keeps their realized profit", () => {
    const closed = computeHoldings([t("BUY", 1, 100, 1), t("SELL", 1, 130, 2)]);
    const s = valuePortfolio(closed, { AAPL: 200 });
    assert.equal(s.holdings.length, 0);
    assert.equal(s.realizedPnl, 30);
    assert.equal(s.totalValue, 0);
  });

  it("handles an empty portfolio", () => {
    const s = valuePortfolio([], {});
    assert.equal(s.totalValue, 0);
    assert.equal(s.unrealizedPnlPct, 0);
  });
});

describe("validateNewTrade", () => {
  it("accepts a valid sell and rejects an oversell with a clear message", () => {
    const existing = [t("BUY", 2, 100, 1)];
    assert.equal(validateNewTrade(existing, t("SELL", 2, 100, 2)), null);
    assert.match(validateNewTrade(existing, t("SELL", 3, 100, 2)) ?? "", /only 2 held/);
  });

  it("rejects a sell dated before the buy", () => {
    assert.notEqual(validateNewTrade([t("BUY", 1, 100, 5)], t("SELL", 1, 100, 1)), null);
  });
});

describe("round", () => {
  it("removes floating-point noise", () => {
    assert.equal(round(0.1 + 0.2), 0.3);
    assert.equal(round(1.005, 2), 1.01);
  });
});
