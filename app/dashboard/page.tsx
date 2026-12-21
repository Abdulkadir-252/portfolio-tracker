import { redirect } from "next/navigation";

import Dashboard from "@/components/Dashboard.tsx";
import { getUserId } from "@/lib/auth.ts";
import { prisma } from "@/lib/db.ts";
import { currentPrices } from "@/lib/priceFeed.ts";
import { toDTO } from "@/lib/trades.ts";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { trades: { orderBy: { executedAt: "desc" } } },
  });
  if (!user) redirect("/login");

  return <Dashboard userName={user.name} initialTrades={user.trades.map(toDTO)} initialPrices={currentPrices()} />;
}
