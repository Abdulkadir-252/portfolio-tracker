import type { Trade } from "@prisma/client";

import type { TradeInput } from "./portfolio.ts";

/** A trade as sent to the browser (numbers instead of Prisma Decimals, ISO dates). */
export interface TradeDTO extends TradeInput {
  id: string;
  fee: number;
  executedAt: string;
}

export function toDTO(t: Trade): TradeDTO {
  return {
    id: t.id,
    symbol: t.symbol,
    side: t.side,
    quantity: t.quantity.toNumber(),
    price: t.price.toNumber(),
    fee: t.fee.toNumber(),
    executedAt: t.executedAt.toISOString(),
  };
}
