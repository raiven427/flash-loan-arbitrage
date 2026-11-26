#!/usr/bin/env node
/**
 * CLI entry point.
 *
 *   npm run scan     -- --network mainnet --base USDC --quote WETH
 *   npm run simulate -- --contract 0x... --network sepolia --base USDC --quote WETH
 *   npm run execute  -- --contract 0x... --network sepolia --base USDC --quote WETH --yes
 *
 * `scan` is read-only and needs no key. `simulate` and `execute` need a signer
 * and a deployed FlashArb contract.
 */

const { ethers } = require("ethers");
const { parseArgs } = require("util");

const arb = require("./arb");
const config = require("./config");

// Expected profit must be at least this multiple of the gas it burns. A thin
// edge disappears on the first gas spike or worse-than-quoted fill.
const MIN_EDGE_MULTIPLE = 2.0;
const DEFAULT_GAS_UNITS = 350000;

const OPTIONS = {
  network: { type: "string", default: "mainnet" },
  base: { type: "string", default: "USDC" },
  quote: { type: "string", default: "WETH" },
  max: { type: "string", default: "50000" },
  "eth-price": { type: "string", default: "3000" },
  "gas-units": { type: "string", default: String(DEFAULT_GAS_UNITS) },
  "slippage-bps": { type: "string", default: "50" },
  "profit-buffer-bps": { type: "string", default: "200" },
  contract: { type: "string" },
  yes: { type: "boolean", default: false },
  help: { type: "boolean", short: "h", default: false },
};

function usage() {
  console.log(`Aave V3 flash loan arbitrage.

Usage:
  node src/run.js <scan|simulate|execute> [options]

Options:
  --network <name>        mainnet | sepolia           (default: mainnet)
  --base <symbol>         token to borrow             (default: USDC)
  --quote <symbol>        token to route through      (default: WETH)
  --max <n>               largest loan, base units    (default: 50000)
  --eth-price <usd>       for gas cost reporting      (default: 3000)
  --gas-units <n>         assumed gas for the cycle   (default: ${DEFAULT_GAS_UNITS})
  --slippage-bps <n>      per-swap tolerance          (default: 50 = 0.5%)
  --profit-buffer-bps <n> on-chain minProfit discount (default: 200 = 2%)
  --contract <address>    deployed FlashArb (simulate/execute)
  --yes                   required by execute
`);
}

function fail(message) {
  console.error(`\n❌ ${message}`);
  process.exit(1);
}

function fmt(value, decimals) {
  return ethers.formatUnits(value, decimals);
}

async function setup(values) {
  const network = config.getNetwork(values.network);
  const base = config.getToken(network, values.base);
  const quote = config.getToken(network, values.quote);

  const { provider, chainId } = await arb.connect(config.getRpcUrl(network));
  console.log(`Connected to ${network.name} (chain id ${chainId})`);

  if (chainId !== network.chainId) {
    fail(`RPC is chain ${chainId}, config says ${network.chainId}. Wrong RPC URL.`);
  }

  const flashFeeBps = await arb.readFlashPremiumBps(provider, network.pool);
  return { network, base, quote, provider, flashFeeBps };
}

/**
 * Print the opportunity plus both gates. Returns true only when it is safe
 * to proceed, so callers cannot accidentally skip the check.
 */
async function report(op, base, quote, values, provider, flashFeeBps) {
  const decimals = base.decimals;

  // Base token is treated as $1 for reporting. USDC and DAI are close enough
  // for the margin policy to be meaningful; change this before trusting a
  // non-stable base.
  const profitUsd = Number(fmt(op.profit, decimals));

  const gasUnits = BigInt(values["gas-units"]);
  const feeData = await provider.getFeeData();
  const gasPriceWei = feeData.maxFeePerGas ?? feeData.gasPrice ?? 0n;
  const gasEth = Number(ethers.formatEther(gasUnits * gasPriceWei));
  const ethPrice = Number(values["eth-price"]);
  const gasUsd = gasEth * ethPrice;

  console.log("\n" + "=".repeat(62));
  console.log("OPPORTUNITY");
  console.log("=".repeat(62));
  console.log(`  buy  ${base.symbol} on ${op.buyDex}`);
  console.log(`  sell ${quote.symbol} on ${op.sellDex}`);
  console.log(`  loan size        ${fmt(op.size, decimals)} ${base.symbol}`);
  console.log(
    `  expected profit  ${fmt(op.profit, decimals)} ${base.symbol}  (~$${profitUsd.toFixed(2)})`,
  );
  console.log(`  flash premium    ${Number(flashFeeBps) / 100}% (read on-chain)`);

  console.log("\n" + "-".repeat(62));
  console.log("GATES");
  console.log("-".repeat(62));
  console.log(
    `  gas estimate     ${gasUnits} units = ${gasEth.toFixed(6)} ETH  (~$${gasUsd.toFixed(2)})`,
  );
  console.log(`  net after gas    $${(profitUsd - gasUsd).toFixed(2)}`);

  if (profitUsd - gasUsd <= 0) {
    console.log("\n  ❌ FAIL: profit does not cover gas. Do not execute.");
    return false;
  }

  if (gasUsd > 0 && profitUsd < gasUsd * MIN_EDGE_MULTIPLE) {
    console.log(
      `\n  ⚠️  FAIL: profit is only ${(profitUsd / gasUsd).toFixed(2)}x gas, ` +
        `policy requires ${MIN_EDGE_MULTIPLE}x.`,
    );
    console.log("     Too thin. A gas spike or worse fill eats it.");
    return false;
  }

  console.log(`\n  ✅ PASS: profit is ${(profitUsd / (gasUsd || 1)).toFixed(2)}x gas.`);
  return true;
}

async function findOpportunity(provider, network, base, quote, values, flashFeeBps) {
  const maxSize = ethers.parseUnits(String(values.max), base.decimals);
  console.log(
    `Scanning ${base.symbol}/${quote.symbol} up to ${values.max} ${base.symbol}...`,
  );

  const op = await arb.scan(provider, network, base, quote, maxSize, flashFeeBps);
  if (!op) {
    console.log("\nNo profitable route right now.");
    console.log("That is the normal result most of the time, not a bug:");
    console.log("these spreads are taken within a block by faster bots.");
  }
  return op;
}

async function cmdScan(values) {
  const { network, base, quote, provider, flashFeeBps } = await setup(values);
  const op = await findOpportunity(provider, network, base, quote, values, flashFeeBps);
  if (!op) return 0;
  await report(op, base, quote, values, provider, flashFeeBps);
  return 0;
}

async function cmdSimulate(values) {
  if (!values.contract) fail("--contract <deployed FlashArb address> is required.");

  const { network, base, quote, provider, flashFeeBps } = await setup(values);
  const op = await findOpportunity(provider, network, base, quote, values, flashFeeBps);
  if (!op) return 1;

  if (!(await report(op, base, quote, values, provider, flashFeeBps))) return 1;

  const signer = arb.getSigner(provider);
  const { hops } = arb.buildHops(op, base, quote, Number(values["slippage-bps"]));
  const minProfit =
    (op.profit * BigInt(10000 - Number(values["profit-buffer-bps"]))) / 10000n;

  const result = await arb.simulate(
    provider,
    values.contract,
    base,
    op,
    hops,
    minProfit,
    signer.address,
  );

  console.log("\n" + "-".repeat(62));
  console.log(`SIMULATION: ${result.ok ? "✅ passed" : "❌ reverted"}`);
  console.log(`  ${String(result.message).slice(0, 400)}`);
  return result.ok ? 0 : 1;
}

async function cmdExecute(values) {
  if (!values.yes) {
    fail("Refusing to send without --yes. Run `simulate` first and read the report.");
  }
  if (!values.contract) fail("--contract <deployed FlashArb address> is required.");

  const { network, base, quote, provider, flashFeeBps } = await setup(values);
  const op = await findOpportunity(provider, network, base, quote, values, flashFeeBps);
  if (!op) return 1;

  if (!(await report(op, base, quote, values, provider, flashFeeBps))) {
    fail("Gates failed, not executing.");
  }

  const signer = arb.getSigner(provider);
  const { hops } = arb.buildHops(op, base, quote, Number(values["slippage-bps"]));
  const minProfit =
    (op.profit * BigInt(10000 - Number(values["profit-buffer-bps"]))) / 10000n;

  const sim = await arb.simulate(
    provider,
    values.contract,
    base,
    op,
    hops,
    minProfit,
    signer.address,
  );
  if (!sim.ok) fail(`Simulation reverted, not sending: ${String(sim.message).slice(0, 300)}`);

  const receipt = await arb.execute(
    provider,
    values.contract,
    base,
    op,
    hops,
    minProfit,
    signer,
  );

  console.log("\n" + "=".repeat(62));
  console.log(`status: ${receipt.status === 1 ? "✅ success" : "❌ reverted"}`);
  console.log(`gas used: ${receipt.gasUsed.toLocaleString()}`);
  if (receipt.status !== 1) {
    console.log("The contract reverted on-chain, so the loan was never taken.");
    console.log("You lost only the gas.");
    return 1;
  }
  return 0;
}

async function main() {
  const { values, positionals } = parseArgs({
    options: OPTIONS,
    allowPositionals: true,
  });

  if (values.help) {
    usage();
    return;
  }

  const command = positionals[0];
  const handlers = { scan: cmdScan, simulate: cmdSimulate, execute: cmdExecute };

  if (!handlers[command]) {
    usage();
    process.exit(command ? 1 : 0);
  }

  const code = await handlers[command](values);
  process.exit(code);
}

main().catch((err) => fail(err.message));
