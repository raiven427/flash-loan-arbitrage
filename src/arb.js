/**
 * Scanning, simulation and execution.
 *
 * The gate is layered on purpose:
 *   1. Off-chain: profit must beat gas and every fee with margin.
 *   2. On-chain: FlashArb reverts unless profit >= minProfit.
 * A stale price or bad quote therefore costs gas, never principal.
 */

const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const dex = require("./dex");

const ARTIFACT_PATH = path.join(__dirname, "..", "artifacts", "FlashArb.json");

const POOL_ABI = [
  "function FLASHLOAN_PREMIUM_TOTAL() view returns (uint128)",
];

const DEFAULT_FLASH_PREMIUM_BPS = 5n; // Aave V3: 0.05%

function loadArtifact() {
  if (!fs.existsSync(ARTIFACT_PATH)) {
    throw new Error("artifacts/FlashArb.json not found. Run: npm run build");
  }
  return JSON.parse(fs.readFileSync(ARTIFACT_PATH, "utf8"));
}

async function connect(rpcUrl) {
  const provider = new ethers.JsonRpcProvider(rpcUrl, undefined, {
    staticNetwork: true,
  });
  const network = await provider.getNetwork();
  return { provider, chainId: Number(network.chainId) };
}

/** Read the Aave premium so fee math is never guessed. */
async function readFlashPremiumBps(provider, poolAddress) {
  try {
    const pool = new ethers.Contract(poolAddress, POOL_ABI, provider);
    return await pool.FLASHLOAN_PREMIUM_TOTAL();
  } catch {
    return DEFAULT_FLASH_PREMIUM_BPS;
  }
}

/**
 * Compare every ordered pair of configured DEXes for one token pair.
 * `base` is the borrowed token, `quote` the token routed through.
 * Returns the most profitable opportunity, or null.
 */
async function scan(provider, network, base, quote, maxSize, flashFeeBps) {
  const names = Object.keys(network.dexs);
  if (names.length < 2) {
    throw new Error(
      `Need at least 2 DEXes configured for "${network.name}" to have a ` +
        `cross-exchange spread. Found: ${names.length ? names.join(", ") : "none"}. ` +
        `Add them in src/config.js.`,
    );
  }

  const reserves = {};
  for (const name of names) {
    try {
      reserves[name] = await dex.readReserves(
        provider,
        network.dexs[name].factory,
        base.address,
        quote.address,
      );
      if (!reserves[name]) {
        console.log(`  ${name}: no ${base.symbol}/${quote.symbol} pair`);
      }
    } catch (err) {
      console.log(`  ${name}: read failed (${err.shortMessage || err.message})`);
      reserves[name] = null;
    }
  }

  let best = null;
  for (const buyName of names) {
    for (const sellName of names) {
      if (buyName === sellName) continue;
      const buyReserves = reserves[buyName];
      const sellReserves = reserves[sellName];
      if (!buyReserves || !sellReserves) continue;

      // buy on buyName (base -> quote), sell on sellName (quote -> base)
      const sellOrdered = [sellReserves[1], sellReserves[0]];
      const { size, profit } = dex.findBestSize(
        buyReserves,
        sellOrdered,
        flashFeeBps,
        1n,
        maxSize,
      );
      if (size === 0n || profit <= 0n) continue;

      if (!best || profit > best.profit) {
        best = {
          buyDex: buyName,
          sellDex: sellName,
          size,
          profit,
          buyReserves,
          sellReserves: sellOrdered,
          buyRouter: network.dexs[buyName].router,
          sellRouter: network.dexs[sellName].router,
        };
      }
    }
  }

  return best;
}

/**
 * Two swaps: base -> quote on the cheaper DEX, quote -> base on the other.
 * minOut applies a slippage tolerance to each leg.
 */
function buildHops(op, base, quote, slippageBps) {
  const quotePerBase = dex.getAmountOut(op.size, op.buyReserves[0], op.buyReserves[1]);
  const basePerQuote = dex.getAmountOut(
    quotePerBase,
    op.sellReserves[0],
    op.sellReserves[1],
  );

  const keep = 10000n - BigInt(slippageBps);

  const hops = [
    [
      ethers.getAddress(op.buyRouter),
      ethers.getAddress(base.address),
      ethers.getAddress(quote.address),
      (quotePerBase * keep) / 10000n,
    ],
    [
      ethers.getAddress(op.sellRouter),
      ethers.getAddress(quote.address),
      ethers.getAddress(base.address),
      (basePerQuote * keep) / 10000n,
    ],
  ];

  return { hops, baseBack: basePerQuote };
}

function getSigner(provider) {
  const raw = (process.env.PRIVATE_KEY || "").trim();
  if (!raw) {
    throw new Error(
      "PRIVATE_KEY is not set. Simulation and execution need a signer.\n" +
        "Use a throwaway testnet key only. Never a key holding real funds.",
    );
  }
  const key = raw.startsWith("0x") ? raw : `0x${raw}`;
  return new ethers.Wallet(key, provider);
}

function contractAt(address, signerOrProvider) {
  return new ethers.Contract(address, loadArtifact().abi, signerOrProvider);
}

/** eth_call the whole cycle. Costs nothing and reverts exactly like the real tx. */
async function simulate(provider, contractAddress, base, op, hops, minProfit, from) {
  const contract = contractAt(contractAddress, provider);
  try {
    await contract.run.staticCall(base.address, op.size, hops, minProfit, { from });
    return { ok: true, message: "simulation passed" };
  } catch (err) {
    return { ok: false, message: err.shortMessage || err.message };
  }
}

/** Send the real transaction and wait for the receipt. */
async function execute(provider, contractAddress, base, op, hops, minProfit, signer) {
  const contract = contractAt(contractAddress, signer);

  const gasEstimate = await contract.run.estimateGas(
    base.address,
    op.size,
    hops,
    minProfit,
  );
  const gasLimit = (gasEstimate * 125n) / 100n;

  const feeData = await provider.getFeeData();
  const overrides = { gasLimit };
  if (feeData.maxFeePerGas) {
    overrides.maxFeePerGas = feeData.maxFeePerGas;
    overrides.maxPriorityFeePerGas = feeData.maxPriorityFeePerGas;
  } else {
    overrides.gasPrice = feeData.gasPrice;
  }

  const tx = await contract.run(base.address, op.size, hops, minProfit, overrides);
  console.log(`  sent: ${tx.hash}`);
  const receipt = await tx.wait();
  return receipt;
}

module.exports = {
  loadArtifact,
  connect,
  readFlashPremiumBps,
  scan,
  buildHops,
  getSigner,
  contractAt,
  simulate,
  execute,
};
