# Portfolio Tracker

A full-stack investment portfolio tracker for stocks and crypto. Users sign up, record their buy and sell trades, and see their portfolio value, profit and loss, and allocation update live as prices move.

**Live demo:** https://portfolio-tracker-08nn.onrender.com (choose "Try the demo account"; free hosting, so the first visit after a quiet spell takes about a minute)

Built with **Next.js 15 (App Router), TypeScript, Prisma, PostgreSQL, Tailwind CSS**, with Server-Sent Events for live prices, JWT cookie auth, unit + end-to-end tests, Docker and GitHub Actions CI.

![CI](https://github.com/Abdulkadir-252/portfolio-tracker/actions/workflows/ci.yml/badge.svg)

## Features

- **Accounts:** sign up / sign in, passwords hashed with bcrypt, sessions in an httpOnly JWT cookie
- **Trades:** record buys and sells with fees and dates; search, filter and delete them, or download them as CSV
- **Live prices:** the server streams prices every 2 seconds over Server-Sent Events; the table flashes green/red on each move
- **P&L:** average-cost basis, unrealized and realized profit and loss, per holding and in total
- **Charts:** allocation donut and live portfolio value line (plain SVG, no chart library)
- **Data integrity:** you cannot sell more than you own, and you cannot delete a buy that a later sell depends on

## Architecture

```
Browser (React client component)
   │  fetch /api/trades, /api/auth/*          EventSource /api/prices/stream
   ▼                                           ▼
Next.js route handlers ──► Prisma ──► PostgreSQL     priceFeed (one shared market per server,
   │                                                   ticks only while someone is watching)
   └── lib/portfolio.ts  (pure P&L maths, shared by server and browser, fully unit-tested)
```

| Path | What it is |
|---|---|
| `lib/portfolio.ts` | Holdings, average cost, realized/unrealized P&L, allocation (pure functions) |
| `lib/market.ts` | Seeded random-walk price feed, same interface a real market-data API would have |
| `lib/priceFeed.ts` | Shared ticker + subscriber list behind the SSE endpoint |
| `lib/auth.ts` | bcrypt hashing, JWT sessions with `jose` |
| `lib/validation.ts` | Zod schemas for every request body |
| `app/api/**` | REST + SSE endpoints |
| `components/Dashboard.tsx` | The live dashboard |

## Design decisions

- **P&L logic is pure and shared.** The same functions validate trades on the server and compute live values in the browser, so the numbers always agree, and they are tested without a database.
- **Server-Sent Events instead of WebSockets.** Prices only flow server → browser, SSE is plain HTTP, and the browser reconnects automatically.
- **Money is stored as `Decimal(20, 8)`**, not floats, so crypto quantities like 0.00012345 BTC are exact in the database.
- **Every query is scoped to the signed-in user**, including deletes (`findFirst({ id, userId })`), so one user can never touch another user's trades.
- **Same error for wrong email and wrong password**, so attackers cannot find out which emails have accounts.

## Run it locally

Requires Node.js 24+ and PostgreSQL (or Docker).

```bash
npm install
cp .env.example .env          # then set AUTH_SECRET (command inside the file)
docker compose up -d db       # or point DATABASE_URL at your own PostgreSQL
npx prisma db push            # create tables
npm run db:seed               # optional demo account: demo@example.com / demo-password
npm run dev                   # http://localhost:3000
```

Or run everything in Docker: `docker compose up --build`

## Tests

```bash
npm test             # 20 unit tests: P&L maths and price feed (no database needed)
npm run typecheck    # TypeScript strict mode
bash scripts/e2e.sh  # end-to-end API tests against a running app + PostgreSQL
```

CI (GitHub Actions) runs all three on every push, with a real PostgreSQL service, then builds the Docker image.

## Deploy

Works on any Node host with PostgreSQL (Railway, Render, Fly.io) using the Dockerfile. Set `DATABASE_URL` and `AUTH_SECRET`. The live price feed keeps state in the server process, so run it as a long-lived server rather than serverless functions.

## Ideas for next steps

- Real market data (e.g. a broker or exchange API) behind the same `Market` interface
- Daily portfolio snapshots for long-term performance charts
- Multiple currencies (TRY/USD) with FX conversion
- CSV import of trades from a broker export
