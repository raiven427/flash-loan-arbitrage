/**
 * Uniswap-V2 style pricing and reserve reads.
 *
 * Shapes match the V2 router exactly (integer math, 0.30% fee), so a quote
 * computed here matches what the router returns for the same reserves.
 */

const { ethers } = require("ethers");

const FEE_BPS = 30n; // 0.30% per swap

const PAIR_ABI = [
  "function getReserves() view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)",
  "function token0() view returns (address)",
];

const FACTORY_ABI = ["function getPair(address tokenA, address tokenB) view returns (address)"];

/**
 * amountOut = (amountIn * (10000 - fee)) * reserveOut
 *             / (reserveIn * 10000 + amountIn * (10000 - fee))
 */
function getAmountOut(amountIn, reserveIn, reserveOut, feeBps = FEE_BPS) {
  if (amountIn <= 0n || reserveIn <= 0n || reserveOut <= 0n) return 0n;
  const inWithFee = amountIn * (10000n - feeBps);
  return (inWithFee * reserveOut) / (reserveIn * 10000n + inWithFee);
}

/**
 * Profit in base-token units for a full round trip, net of the flash premium.
 * Negative means loss.
 *
 * @param {bigint} size          loan size in base units
 * @param {[bigint,bigint]} buy  (baseReserve, quoteReserve) on the buy DEX
 * @param {[bigint,bigint]} sell (quoteReserve, baseReserve) on the sell DEX
 * @param {bigint} flashFeeBps   Aave premium in basis points
 */
function roundTripProfit(size, buy, sell, flashFeeBps) {
  const quoteReceived = getAmountOut(size, buy[0], buy[1]);
  if (quoteReceived === 0n) return 0n;

  const baseBack = getAmountOut(quoteReceived, sell[0], sell[1]);
  if (baseBack === 0n) return 0n;

  const premium = (size * flashFeeBps + 9999n) / 10000n;
  return baseBack - size - premium;
}

/**
 * Search loan sizes for the most profitable one.
 *
 * Profit is concave in size, so a geometric grid plus a local refinement finds
 * the peak without solving the cubic in closed form. Precision loss from Number
 * only affects which sizes are tried; every profit figure is exact BigInt.
 */
function findBestSize(buy, sell, flashFeeBps, minSize, maxSize, samples = 160) {
  if (minSize <= 0n || maxSize <= minSize) return { size: 0n, profit: 0n };

  const minF = Number(minSize);
  const maxF = Number(maxSize);
  const ratio = maxF / minF;

  let bestSize = 0n;
  let bestProfit = 0n;

  for (let i = 1; i <= samples; i += 1) {
    const size = BigInt(Math.floor(minF * Math.pow(ratio, i / samples)));
    if (size <= 0n) continue;
    const profit = roundTripProfit(size, buy, sell, flashFeeBps);
    if (profit > bestProfit) {
      bestSize = size;
      bestProfit = profit;
    }
  }

  if (bestSize === 0n) return { size: 0n, profit: 0n };

  let step = bestSize / 20n || 1n;
  for (let round = 0; round < 6; round += 1) {
    for (const candidate of [bestSize - step, bestSize + step]) {
      if (candidate <= minSize || candidate >= maxSize) continue;
      const profit = roundTripProfit(candidate, buy, sell, flashFeeBps);
      if (profit > bestProfit) {
        bestSize = candidate;
        bestProfit = profit;
      }
    }
    step = step / 2n || 1n;
  }

  return { size: bestSize, profit: bestProfit };
}

/** Reserves ordered as (tokenA, tokenB), or null when no pair exists. */
async function readReserves(provider, factoryAddress, tokenA, tokenB) {
  const factory = new ethers.Contract(factoryAddress, FACTORY_ABI, provider);
  const pairAddress = await factory.getPair(tokenA, tokenB);
  if (pairAddress === ethers.ZeroAddress) return null;

  const pair = new ethers.Contract(pairAddress, PAIR_ABI, provider);
  const [reserve0, reserve1] = await pair.getReserves();
  const token0 = await pair.token0();

  return token0.toLowerCase() === tokenA.toLowerCase()
    ? [reserve0, reserve1]
    : [reserve1, reserve0];
}

module.exports = { FEE_BPS, getAmountOut, roundTripProfit, findBestSize, readReserves };
