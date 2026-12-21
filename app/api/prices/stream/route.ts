import { currentPrices, subscribe } from "@/lib/priceFeed.ts";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Live prices over Server-Sent Events: one "data:" message per tick. */
export async function GET(request: Request) {
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  const stream = new ReadableStream({
    start(controller) {
      const send = (prices: Record<string, number>) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ t: Date.now(), prices })}\n\n`));
        } catch {
          cleanup();
        }
      };
      const cleanup = () => {
        unsubscribe?.();
        if (heartbeat) clearInterval(heartbeat);
      };

      send(currentPrices());
      unsubscribe = subscribe(send);
      // Comment line every 15 s keeps proxies from closing an idle connection.
      heartbeat = setInterval(() => controller.enqueue(encoder.encode(": ping\n\n")), 15_000);
      request.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });
    },
    cancel() {
      unsubscribe?.();
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
