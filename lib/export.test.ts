import assert from "node:assert/strict";
import { test } from "node:test";

import { filterTrades, toCsv, tradesCsv } from "./export.ts";
import type { TradeDTO } from "./trades.ts";

const trade = (over: Partial<TradeDTO>): TradeDTO => ({ id: "1", symbol: "AAPL", side: "BUY", quantity: 2, price: 100, fee: 1.5, executedAt: "2026-01-02T10:00:00.000Z", ...over }) as TradeDTO;
const names: Record<string, string> = { AAPL: "Apple", BTC: "Bitcoin" };
const nameOf = (s: string) => names[s] ?? s;
const trades = [trade({ id: "1" }), trade({ id: "2", symbol: "BTC", side: "SELL" }), trade({ id: "3", symbol: "BTC" })];

test("filters by symbol, asset name and side", () => {
  const ids = (search: string, side: "" | "BUY" | "SELL" = "") => filterTrades(trades, search, side, nameOf).map((t) => t.id);
  assert.deepEqual(ids(""), ["1", "2", "3"]);
  assert.deepEqual(ids(" bit "), ["2", "3"]);
  assert.deepEqual(ids("aap"), ["1"]);
  assert.deepEqual(ids("btc", "SELL"), ["2"]);
  assert.deepEqual(ids("gold"), []);
});

test("the total adds the fee to a buy and takes it off a sale", () => {
  const lines = tradesCsv(trades.slice(0, 2), nameOf).split("\r\n");
  assert.equal(lines[1], "2026-01-02T10:00:00.000Z,BUY,AAPL,Apple,2,100,1.5,201.5");
  assert.ok(lines[2]!.endsWith(",198.5"));
});

test("escapes CSV and never lets text become a formula", () => {
  assert.equal(toCsv([['a "b", c', "=1+1", -5]]), '"a ""b"", c",\'=1+1,-5');
});
