import { NextResponse } from "next/server";

import { getUserId } from "@/lib/auth.ts";
import { prisma } from "@/lib/db.ts";
import { validateNewTrade } from "@/lib/portfolio.ts";
import { toDTO } from "@/lib/trades.ts";
import { firstError, tradeSchema } from "@/lib/validation.ts";

const UNAUTHORIZED = () => NextResponse.json({ error: "Not signed in" }, { status: 401 });

export async function GET() {
  const userId = await getUserId();
  if (!userId) return UNAUTHORIZED();
  const trades = await prisma.trade.findMany({ where: { userId }, orderBy: { executedAt: "desc" } });
  return NextResponse.json(trades.map(toDTO));
}

export async function POST(request: Request) {
  const userId = await getUserId();
  if (!userId) return UNAUTHORIZED();

  const parsed = tradeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });

  // Check the whole history stays valid (e.g. you cannot sell what you don't own).
  const existing = (await prisma.trade.findMany({ where: { userId, symbol: parsed.data.symbol } })).map(toDTO);
  const problem = validateNewTrade(existing, parsed.data);
  if (problem) return NextResponse.json({ error: problem }, { status: 422 });

  const trade = await prisma.trade.create({ data: { ...parsed.data, userId } });
  return NextResponse.json(toDTO(trade), { status: 201 });
}
