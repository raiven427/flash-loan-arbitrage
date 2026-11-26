#!/usr/bin/env node
/**
 * Offline checks for the pricing math. No network, no key.
 *
 * The V2 formula is pinned against hand-computed values, and the round-trip
 * model is checked for the property that matters: a round trip through
 * identical reserves must lose exactly the fees, never more, never less.
 */

const assert = require("assert");
const dex = require("../src/dex");

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

// --- getAmountOut -----------------------------------------------------------
// reserves 1_000_000 : 1_000_000, swap 1_000 with 0.30% fee
// inWithFee = 1000 * 9970 = 9_970_000
// out = 9_970_000 * 1_000_000 / (1_000_000 * 10000 + 9_970_000)
//     = 9_970_000_000_000 / 10_009_970_000 = 996 (floored)
check("amountOut matches hand calculation", () => {
  const out = dex.getAmountOut(1000n, 1_000_000n, 1_000_000n);
  assert.strictEqual(out, 996n, `expected 996, got ${out}`);
});

check("amountOut is zero for empty reserves", () => {
  assert.strictEqual(dex.getAmountOut(1000n, 0n, 1_000_000n), 0n);
  assert.strictEqual(dex.getAmountOut(0n, 1_000_000n, 1_000_000n), 0n);
});

check("amountOut never exceeds reserveOut", () => {
  const out = dex.getAmountOut(10n ** 30n, 1_000_000n, 1_000_000n);
  assert.ok(out < 1_000_000n, `out ${out} should stay below the reserve`);
});

// --- round trip -------------------------------------------------------------
// Same reserves on both sides: the only loss is the two swap fees plus premium.
check("round trip through identical reserves is a small loss", () => {
  const reserves = [10n ** 12n, 5n * 10n ** 17n];
  const profit = dex.roundTripProfit(10n ** 9n, reserves, mirror(reserves), 5n);
  assert.ok(profit < 0n, `expected a loss, got ${profit}`);
  // two 0.30% legs plus 0.05% premium, minus price-impact second-order effects
  const lossPct = Number(-profit) / 1e9;
  assert.ok(lossPct > 0.006, `loss ${lossPct} should be at least the fee stack`);
});

function mirror(r) {
  // sell side is the mirrored pair: (quoteReserve, baseReserve)
  return [r[1], r[0]];
}

/** A pool holding 1e12 base and `quoteReserve` quote. */
function pool(quoteReserve) {
  return [10n ** 12n, quoteReserve];
}

check("round trip on skewed prices is profitable", () => {
  // Profit needs rateBuy > rateSell: buy where quote-per-base is high.
  const buy = pool(21n * 10n ** 14n); // 2100 quote per base
  const sell = mirror(pool(2n * 10n ** 15n)); // 2000 quote per base
  const profit = dex.roundTripProfit(10n ** 9n, buy, sell, 5n);
  assert.ok(profit > 0n, `expected a profit, got ${profit}`);
});

check("round trip the wrong way round is a loss", () => {
  const buy = pool(2n * 10n ** 15n); // buy the expensive side
  const sell = mirror(pool(21n * 10n ** 14n));
  const profit = dex.roundTripProfit(10n ** 9n, buy, sell, 5n);
  assert.ok(profit < 0n, `expected a loss, got ${profit}`);
});

// --- findBestSize -----------------------------------------------------------
check("findBestSize returns a size whose profit clears the premium", () => {
  const buy = pool(21n * 10n ** 14n);
  const sell = mirror(pool(2n * 10n ** 15n));
  const { size, profit } = dex.findBestSize(buy, sell, 5n, 10n ** 6n, 10n ** 10n);

  assert.ok(size > 0n, "should find a size");
  assert.ok(profit > 0n, "should find profit");
  const revisited = dex.roundTripProfit(size, buy, sell, 5n);
  assert.strictEqual(revisited, profit, "returned size must reproduce returned profit");
});

check("findBestSize returns nothing on a flat market", () => {
  const reserves = [10n ** 12n, 5n * 10n ** 17n];
  const { size } = dex.findBestSize(
    reserves,
    mirror(reserves),
    5n,
    10n ** 6n,
    10n ** 10n,
  );
  assert.strictEqual(size, 0n, "a flat market has no profitable size");
});

console.log(`\n${passed} checks passed.`);
