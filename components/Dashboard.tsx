"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { AllocationDonut, ValueLine } from "@/components/Charts.tsx";
import { ASSETS, getAsset } from "@/lib/assets.ts";
import type { Prices } from "@/lib/market.ts";
import { computeHoldings, valuePortfolio } from "@/lib/portfolio.ts";
import type { TradeDTO } from "@/lib/trades.ts";

const MAX_POINTS = 90;

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const signed = (n: number) => `${n >= 0 ? "+" : ""}${usd(n)}`;
const pct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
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
    const res = await fetch("/api/trades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) return setFormError(data.error ?? "Could not save the trade");
    setTrades((t) => [data as TradeDTO, ...t]);
    form.reset();
  }

  async function deleteTrade(id: string) {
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
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">📈 Portfolio Tracker</h1>
          <p className="text-sm text-slate-400">
            Hi {userName} ·{" "}
            <span className={connected ? "gain" : "text-amber-400"}>{connected ? "● live prices" : "○ connecting…"}</span>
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

      <section className="card overflow-x-auto">
        <h2 className="mb-3 font-semibold">Holdings</h2>
        <table className="w-full text-sm">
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
                    <span className="text-slate-500">{getAsset(h.symbol)?.name}</span>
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
            <select name="symbol" className="input" required>
              {ASSETS.map((a) => (
                <option key={a.symbol} value={a.symbol}>{a.symbol} · {a.name}</option>
              ))}
            </select>
            <select name="side" className="input">
              <option value="BUY">Buy</option>
              <option value="SELL">Sell</option>
            </select>
            <input name="quantity" type="number" step="any" min="0" placeholder="Quantity" className="input" required />
            <input name="price" type="number" step="any" min="0" placeholder="Price (USD)" className="input" required />
            <input name="fee" type="number" step="any" min="0" placeholder="Fee (optional)" className="input" />
            <input
              name="executedAt"
              type="datetime-local"
              className="input"
              required
              defaultValue={new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)}
            />
          </div>
          {formError && <p className="text-sm text-rose-400">{formError}</p>}
          <button className="btn w-full">Save trade</button>
        </form>

        <div className="card overflow-x-auto lg:col-span-2">
          <h2 className="mb-3 font-semibold">Trade history</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-slate-400">
              <tr>
                <th className="py-2">Date</th>
                <th>Side</th>
                <th>Asset</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Price</th>
                <th className="text-right">Fee</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {trades.map((t) => (
                <tr key={t.id} className="border-t border-slate-800">
                  <td className="py-2">{new Date(t.executedAt).toLocaleDateString()}</td>
                  <td className={t.side === "BUY" ? "gain" : "loss"}>{t.side}</td>
                  <td>{t.symbol}</td>
                  <td className="text-right">{t.quantity}</td>
                  <td className="text-right">{usd(t.price)}</td>
                  <td className="text-right">{usd(t.fee)}</td>
                  <td className="text-right">
                    <button onClick={() => deleteTrade(t.id)} className="text-slate-500 hover:text-rose-400" aria-label="Delete trade">✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-center text-xs text-slate-500">Prices come from a simulated market feed for demonstration. Not investment advice.</p>
    </main>
  );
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
