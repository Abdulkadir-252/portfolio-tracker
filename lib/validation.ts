import { z } from "zod";

import { SYMBOLS } from "./assets.ts";

export const credentialsSchema = z.object({
  email: z.email().max(200).transform((e) => e.toLowerCase()),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export const registerSchema = credentialsSchema.extend({
  name: z.string().trim().min(1).max(80),
});

export const tradeSchema = z.object({
  symbol: z.enum(SYMBOLS as [string, ...string[]]),
  side: z.enum(["BUY", "SELL"]),
  quantity: z.coerce.number().positive().max(1e9),
  price: z.coerce.number().positive().max(1e9),
  fee: z.coerce.number().min(0).max(1e6).default(0),
  executedAt: z.coerce
    .date()
    .refine((d) => d.getTime() <= Date.now() + 60_000, "Trade date cannot be in the future"),
});

export type TradeBody = z.infer<typeof tradeSchema>;

/** First error message from a failed parse, for showing in the UI. */
export function firstError(error: z.ZodError): string {
  const issue = error.issues[0];
  return issue ? `${issue.path.join(".") || "input"}: ${issue.message}` : "Invalid input";
}
