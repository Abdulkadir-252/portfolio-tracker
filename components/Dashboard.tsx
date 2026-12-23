"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";

import { AllocationDonut, ValueLine } from "@/components/Charts.tsx";
import { ASSETS, getAsset } from "@/lib/assets.ts";
import { filterTrades, tradesCsv } from "@/lib/export.ts";
import type { Prices } from "@/lib/market.ts";
import { computeHoldings, valuePortfolio } from "@/lib/portfolio.ts";
import type { TradeDTO } from "@/lib/trades.ts";

const MAX_POINTS = 90;

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const signed = (n: number) => `${n >= 0 ? "+" : ""}${usd(n)}`;
const pct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
const nameOf = (symbol: string) => getAsset(symbol)?.name ?? symbol;
const localNow = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const tone = (n: number) => (n >= 0 ? "gain" : "loss");

interface Props {
  userName: string;
  initialTrades: TradeDTO[];
  initialPrices: Prices;
}

export default function Dashboard({ userName, initialTrades, initialPrices }: Props) {
  const router = useRouter();
  const [trades, setTrades] = useState(initialTrades);
  const [{ prices, previous }, setQuotes] = useState({ prices: initialPrices, previous: initialPrices });
  const [connected, setConnected] = useState(false);
  const [history, setHistory] = useState<{ t: number; value: number }[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [side, setSide] = useState<"" | "BUY" | "SELL">("");
  // Dates depend on the visitor's time zone, which the server does not know, so they appear after loading.
  const [now, setNow] = useState("");
  useEffect(() => setNow(localNow()), []);
  const shown = useMemo(() => filterTrades(trades, search, side, nameOf), [trades, search, side]);

  // Live prices (Server-Sent Events). EventSource reconnects by itself if the connection drops.
  useEffect(() => {
    const source = new EventSource("/api/prices/stream");
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.onmessage = (event) => {
      const { prices: next } = JSON.parse(event.data) as { prices: Prices };
      setQuotes((q) => ({ prices: next, previous: q.prices }));
    };
    return () => source.close();
  }, []);

  const holdings = useMemo(() => computeHoldings(trades), [trades]);
  const summary = useMemo(() => valuePortfolio(holdings, prices), [holdings, prices]);

  useEffect(() => {
    setHistory((h) => [...h, { t: Date.now(), value: summary.totalValue }].slice(-MAX_POINTS));
  }, [summary.totalValue]);

  async function addTrade(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setFormError(null);
    const body = Object.fromEntries(new FormData(form));
    // The form holds local time without a zone; send the exact moment.
    body.executedAt = new Date(String(body.executedAt)).toISOString();
    const res = await fetch("/api/trades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) return setFormError(data.error ?? "Could not save the trade");
    setTrades((t) => [data as TradeDTO, ...t]);
    form.reset();
    setNow(localNow());
  }

  function downloadTrades() {
    const url = URL.createObjectURL(new Blob(["\uFEFF", tradesCsv(shown, nameOf)], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "trades.csv" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function deleteTrade(id: string) {
    if (!confirm("Delete this trade?")) return;
    const res = await fetch(`/api/trades/${id}`, { method: "DELETE" });
    if (res.ok) setTrades((t) => t.filter((x) => x.id !== id));
    else alert((await res.json()).error);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold"><img src="/icon.svg" alt="" width={28} height={28} /> Portfolio Tracker</h1>
          <p className="text-sm text-slate-400">
            Hi {userName},{" "}
            <span className={connected ? "gain" : "text-amber-400"}>{connected ? "prices are live" : "connecting to prices…"}</span>
          </p>
        </div>
        <button onClick={logout} className="text-sm text-slate-400 hover:text-white">Sign out</button>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total value" value={usd(summary.totalValue)} />
        <Stat label="Invested (cost)" value={usd(summary.totalCost)} />
        <Stat
          label="Unrealized P&L"
          value={signed(summary.unrealizedPnl)}
          sub={pct(summary.unrealizedPnlPct)}
          className={tone(summary.unrealizedPnl)}
        />
        <Stat label="Realized P&L" value={signed(summary.realizedPnl)} className={tone(summary.realizedPnl)} />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="mb-3 font-semibold">Value (this session)</h2>
          <ValueLine points={history} />
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Allocation</h2>
          <AllocationDonut holdings={summary.holdings} />
        </div>
      </section>

      <section className="card overflow-x-auto" tabIndex={0} aria-label="Holdings">
        <h2 className="mb-3 font-semibold">Holdings</h2>
        <table className="w-full min-w-[38rem] text-sm">
          <thead className="text-left text-slate-400">
            <tr>
              <th className="py-2">Asset</th>
              <th className="text-right">Quantity</th>
              <th className="text-right">Avg cost</th>
              <th className="text-right">Price</th>
              <th className="text-right">Value</th>
              <th className="text-right">P&L</th>
            </tr>
          </thead>
          <tbody>
            {summary.holdings.map((h) => {
              const moved = h.price - (previous[h.symbol] ?? h.price);
              return (
                <tr key={h.symbol} className="border-t border-slate-800">
                  <td className="py-2">
                    <span className="font-medium">{h.symbol}</span>{" "}
                    <span className="text-slate-400">{nameOf(h.symbol)}</span>
                  </td>
                  <td className="text-right">{h.quantity}</td>
                  <td className="text-right">{usd(h.averageCost)}</td>
                  <td className={`text-right transition-colors ${moved > 0 ? "gain" : moved < 0 ? "loss" : ""}`}>
                    {usd(h.price)}
                  </td>
                  <td className="text-right">{usd(h.marketValue)}</td>
                  <td className={`text-right ${tone(h.unrealizedPnl)}`}>
                    {signed(h.unrealizedPnl)} <span className="text-xs">({pct(h.unrealizedPnlPct)})</span>
                  </td>
                </tr>
              );
            })}
            {summary.holdings.length === 0 && (
              <tr>
                <td colSpan={6} className="py-4 text-center text-slate-400">Add your first trade below.</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <form onSubmit={addTrade} className="card space-y-3">
          <h2 className="font-semibold">Add trade</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Asset"><select name="symbol" className="input" required>
              {ASSETS.map((a) => (
                <option key={a.symbol} value={a.symbol}>{a.name} ({a.symbol})</option>
              ))}
            </select></Field>
            <Field label="Type"><select name="side" className="input">
              <option value="BUY">Buy</option>
              <option value="SELL">Sell</option>
            </select></Field>
            <Field label="Quantity"><input name="quantity" type="number" step="any" min="0" className="input" required /></Field>
            <Field label="Price (USD)"><input name="price" type="number" step="any" min="0" className="input" required /></Field>
            <Field label="Fee (optional)"><input name="fee" type="number" step="any" min="0" className="input" /></Field>
            <div className="col-span-2"><Field label="Date and time"><input
              key={now}
              name="executedAt"
              type="datetime-local"
              className="input"
              required
              defaultValue={now}
            /></Field></div>
          </div>
          {formError && <p role="alert" className="text-sm text-rose-400">{formError}</p>}
          <button className="btn w-full">Save trade</button>
        </form>

        <div className="card min-w-0 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h2 className="mr-auto font-semibold">Trade history</h2>
            <input type="search" aria-label="Search trades" placeholder="Search asset" value={search} onChange={(e) => setSearch(e.target.value)} className="input !w-36" />
            <select aria-label="Trade type" value={side} onChange={(e) => setSide(e.target.value as typeof side)} className="input !w-auto">
              <option value="">Buys and sells</option>
              <option value="BUY">Buys</option>
              <option value="SELL">Sells</option>
            </select>
            <button type="button" onClick={downloadTrades} disabled={shown.length === 0} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800 disabled:opacity-50">Download CSV</button>
          </div>
          <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Trade history">
          <table className="w-full min-w-[34rem] text-sm">
            <thead className="text-left text-slate-400">
              <tr>
                <th className="py-2">Date</th>
                <th>Side</th>
                <th>Asset</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Price</th>
                <th className="text-right">Fee</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr key={t.id} className="border-t border-slate-800">
                  <td className="py-2">{now && new Date(t.executedAt).toLocaleDateString()}</td>
                  <td className={t.side === "BUY" ? "gain" : "loss"}>{t.side === "BUY" ? "Buy" : "Sell"}</td>
                  <td>{t.symbol}</td>
                  <td className="text-right">{t.quantity}</td>
                  <td className="text-right">{usd(t.price)}</td>
                  <td className="text-right">{usd(t.fee)}</td>
                  <td className="text-right">
                    <button onClick={() => deleteTrade(t.id)} className="px-2 py-1 text-slate-400 hover:text-rose-400" aria-label={`Delete ${t.symbol} trade`}>✕</button>
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr><td colSpan={7} className="py-4 text-center text-slate-400">{trades.length ? "No trades match." : "No trades yet."}</td></tr>
              )}
            </tbody>
          </table>
          </div>
        </div>
      </section>

      <p className="text-center text-sm text-slate-400">Prices come from a simulated market feed for demonstration. Not investment advice.</p>
    </main>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1 text-sm"><span className="text-slate-400">{label}</span>{children}</label>;
}

function Stat({ label, value, sub, className = "" }: { label: string; value: string; sub?: string; className?: string }) {
  return (
    <div className="card">
      <p className="text-sm text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${className}`}>{value}</p>
      {sub && <p className={`text-sm ${className}`}>{sub}</p>}
    </div>
  );
}
