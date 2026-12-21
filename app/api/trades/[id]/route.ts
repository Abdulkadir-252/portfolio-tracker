import { NextResponse } from "next/server";

import { getUserId } from "@/lib/auth.ts";
import { prisma } from "@/lib/db.ts";
import { computeHoldings } from "@/lib/portfolio.ts";
import { toDTO } from "@/lib/trades.ts";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { id } = await params;
  const trade = await prisma.trade.findFirst({ where: { id, userId } }); // only your own trades
  if (!trade) return NextResponse.json({ error: "Trade not found" }, { status: 404 });

  // Deleting a BUY could leave a later SELL without shares: refuse that.
  const remaining = (await prisma.trade.findMany({ where: { userId, symbol: trade.symbol } }))
    .filter((t) => t.id !== id)
    .map(toDTO);
  try {
    computeHoldings(remaining);
  } catch (err) {
    return NextResponse.json(
      { error: `Cannot delete: later trades depend on it (${(err as Error).message})` },
      { status: 422 },
    );
  }

  await prisma.trade.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}
