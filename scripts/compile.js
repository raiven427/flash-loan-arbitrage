#!/usr/bin/env node
/**
 * Compile contracts/FlashArb.sol with solc-js and write the artifact the
 * Python bot needs (ABI + bytecode).
 *
 *   npm install
 *   npm run build
 *
 * Writes artifacts/FlashArb.json.
 */

const fs = require("fs");
const path = require("path");
const solc = require("solc");

const ROOT = path.resolve(__dirname, "..");
const SOURCE = path.join(ROOT, "contracts", "FlashArb.sol");
const OUT_DIR = path.join(ROOT, "artifacts");

const source = fs.readFileSync(SOURCE, "utf8");

const input = {
  language: "Solidity",
  sources: { "FlashArb.sol": { content: source } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    outputSelection: {
      "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] },
    },
  },
};

function findImport(importPath) {
  // This contract is self-contained; anything else is a mistake.
  return { error: `unexpected import: ${importPath}` };
}

const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImport }));

let failed = false;
for (const err of output.errors || []) {
  const where = err.formattedMessage || err.message;
  if (err.severity === "error") {
    failed = true;
    console.error(where);
  } else {
    console.warn(where);
  }
}

if (failed) {
  console.error("\nCompilation failed.");
  process.exit(1);
}

const contract = output.contracts["FlashArb.sol"].FlashArb;
const bytecode = contract.evm.bytecode.object;
if (!bytecode || bytecode.length === 0) {
  console.error("Compiled but produced no bytecode.");
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const artifact = {
  contractName: "FlashArb",
  compiler: solc.version(),
  abi: contract.abi,
  bytecode: "0x" + bytecode,
  deployedBytecode: "0x" + contract.evm.deployedBytecode.object,
};
const dest = path.join(OUT_DIR, "FlashArb.json");
fs.writeFileSync(dest, JSON.stringify(artifact, null, 2));

console.log(`Compiled with ${solc.version()}`);
console.log(`Bytecode: ${(bytecode.length / 2).toLocaleString()} bytes`);
console.log(`ABI entries: ${contract.abi.length}`);
console.log(`Wrote ${path.relative(ROOT, dest)}`);
