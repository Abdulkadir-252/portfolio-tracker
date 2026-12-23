import type { TradeDTO } from "./trades.ts";

/** Trades matching a search (symbol or asset name) and a side. An empty search matches everything. */
export function filterTrades(trades: readonly TradeDTO[], search: string, side: "" | "BUY" | "SELL", nameOf: (symbol: string) => string): TradeDTO[] {
  const q = search.trim().toLowerCase();
  return trades.filter((t) => (!side || t.side === side) && (!q || t.symbol.toLowerCase().includes(q) || nameOf(t.symbol).toLowerCase().includes(q)));
}

function cell(value: string | number): string {
  let s = String(value);
  // Text that starts like a formula would run in Excel, so quote it. Plain numbers are safe.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function toCsv(rows: ReadonlyArray<ReadonlyArray<string | number>>): string {
  return rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

export function tradesCsv(trades: readonly TradeDTO[], nameOf: (symbol: string) => string): string {
  return toCsv([
    ["Date", "Side", "Symbol", "Asset", "Quantity", "Price (USD)", "Fee (USD)", "Total (USD)"],
    ...trades.map((t) => [
      new Date(t.executedAt).toISOString(), t.side, t.symbol, nameOf(t.symbol), t.quantity, t.price, t.fee,
      // What the trade cost, or what it brought in after the fee.
      Number((t.side === "BUY" ? t.quantity * t.price + t.fee : t.quantity * t.price - t.fee).toFixed(2)),
    ]),
  ]);
}
