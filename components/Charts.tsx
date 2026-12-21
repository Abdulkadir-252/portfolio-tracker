"use client";

import type { ValuedHolding } from "@/lib/portfolio.ts";

const COLORS = ["#34d399", "#60a5fa", "#f472b6", "#fbbf24", "#a78bfa", "#22d3ee", "#fb923c", "#94a3b8"];

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

/** Donut chart of how the portfolio is split between assets. */
export function AllocationDonut({ holdings }: { holdings: ValuedHolding[] }) {
  const r = 60;
  const circumference = 2 * Math.PI * r;
  let offset = 0;

  if (holdings.length === 0) return <p className="text-sm text-slate-400">No open positions yet.</p>;

  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 160 160" className="h-40 w-40 -rotate-90" role="img" aria-label="Allocation by asset">
        <circle cx="80" cy="80" r={r} fill="none" stroke="#1e293b" strokeWidth="22" />
        {holdings.map((h, i) => {
          const length = (h.weight / 100) * circumference;
          const segment = (
            <circle
              key={h.symbol}
              cx="80"
              cy="80"
              r={r}
              fill="none"
              stroke={COLORS[i % COLORS.length]}
              strokeWidth="22"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
            >
              <title>{`${h.symbol}: ${h.weight}%`}</title>
            </circle>
          );
          offset += length;
          return segment;
        })}
      </svg>
      <ul className="space-y-1 text-sm">
        {holdings.map((h, i) => (
          <li key={h.symbol} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />
            <span className="w-12 font-medium">{h.symbol}</span>
            <span className="text-slate-400">{h.weight.toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Line chart of total portfolio value since the page was opened. */
export function ValueLine({ points }: { points: { t: number; value: number }[] }) {
  if (points.length < 2) return <p className="text-sm text-slate-400">Waiting for live prices…</p>;

  const w = 600;
  const h = 160;
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => (i / (points.length - 1)) * w;
  const y = (v: number) => h - 8 - ((v - min) / span) * (h - 16);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const up = values[values.length - 1] >= values[0];
  const color = up ? "#34d399" : "#fb7185";

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-40 w-full" preserveAspectRatio="none" role="img" aria-label="Portfolio value over time">
        <path d={`${path} L${w},${h} L0,${h} Z`} fill={color} opacity="0.12" />
        <path d={path} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1 flex justify-between text-xs text-slate-500">
        <span>low {usd(min)}</span>
        <span>high {usd(max)}</span>
      </div>
    </div>
  );
}
