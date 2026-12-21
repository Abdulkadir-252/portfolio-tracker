// Creates a demo account with a few trades. Run: npm run db:seed
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEMO_EMAIL = "demo@example.com";
const DEMO_PASSWORD = "demo-password"; // demo account only

const day = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000);

async function main() {
  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });
  await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      name: "Demo User",
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
      trades: {
        create: [
          { symbol: "AAPL", side: "BUY", quantity: 10, price: 210, fee: 1, executedAt: day(60) },
          { symbol: "MSFT", side: "BUY", quantity: 4, price: 415, fee: 1, executedAt: day(45) },
          { symbol: "BTC", side: "BUY", quantity: 0.05, price: 88000, fee: 5, executedAt: day(30) },
          { symbol: "ETH", side: "BUY", quantity: 1.5, price: 3100, fee: 3, executedAt: day(20) },
          { symbol: "AAPL", side: "SELL", quantity: 3, price: 228, fee: 1, executedAt: day(10) },
          { symbol: "NVDA", side: "BUY", quantity: 12, price: 132, fee: 1, executedAt: day(5) },
        ],
      },
    },
  });
  console.log(`Seeded ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main().finally(() => prisma.$disconnect());
