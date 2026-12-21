import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ASSETS } from "./assets.ts";
import { createMarket, seededRandom } from "./market.ts";

describe("market feed", () => {
  it("is deterministic for the same seed", () => {
    const a = createMarket(42);
    const b = createMarket(42);
    for (let i = 0; i < 10; i++) assert.deepEqual(a.tick(), b.tick());
  });

  it("starts at the base prices and quotes every asset", () => {
    const snap = createMarket(1).snapshot();
    for (const asset of ASSETS) assert.equal(snap[asset.symbol], asset.basePrice);
  });

  it("moves prices by small steps and never below zero", () => {
    const market = createMarket(7);
    let prev = market.snapshot();
    for (let i = 0; i < 2000; i++) {
      const next = market.tick();
      for (const symbol of Object.keys(next)) {
        assert.ok(next[symbol] > 0);
        assert.ok(Math.abs(next[symbol] / prev[symbol] - 1) < 0.0101, `${symbol} jumped too far`);
      }
      prev = next;
    }
  });

  it("snapshot returns a copy that callers cannot mutate", () => {
    const market = createMarket(3);
    const snap = market.snapshot();
    snap.AAPL = -1;
    assert.notEqual(market.snapshot().AAPL, -1);
  });

  it("seededRandom stays in [0, 1)", () => {
    const r = seededRandom(123);
    for (let i = 0; i < 1000; i++) {
      const x = r();
      assert.ok(x >= 0 && x < 1);
    }
  });
});
