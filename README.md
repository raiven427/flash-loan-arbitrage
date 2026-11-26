# Flash Loan Learning Framework

An **educational** sandbox for understanding flash loans and the strategies
people attempt with them — plus a persistent memory system that records
mistakes so they are not repeated in later sessions.

> ⚠️ **This is a learning tool, not a trading bot.**
> It does not connect to a wallet, a node, or any exchange, and it cannot
> borrow, trade, or earn anything. It teaches the mechanics and the cost
> math, and it remembers what you got wrong.

## Why there is no "profit bot"

A program that automatically takes flash loans and hunts profit would need
to win a race against well-funded, highly optimised MEV bots on every block.
The realistic outcome for a first attempt is losing money to gas and fees.
Every documented case of "easy flash loan profit" is either a tutorial that
omits the cost stack, or a front-end for a scam. So this framework does the
useful part instead: it makes the cost math concrete and keeps a record of
your reasoning so you improve.

## Files

| Path | Purpose |
|------|---------|
| `flash_learning_framework.py` | Main program: lessons + mistake memory |
| `lessons/01_flash_loans_basic.md` | How flash loans work |
| `lessons/02_arbitrage_basic.md` | Arbitrage and why it usually loses |
| `lessons/03_gas_awareness.md` | Gas costs, worked examples |
| `ai_memory.json` | Persisted mistakes and lessons (created on first run) |
| `logs/` | Space for your own session notes |

## Running it

```bash
python flash_learning_framework.py
```

No dependencies. Python 3.8+.

## Commands

| Command | What it does |
|---------|--------------|
| `lessons` | List available lessons |
| `flash_loans_basic` | Lesson 1 — mechanics |
| `arbitrage_basic` | Lesson 2 — arbitrage math |
| `gas_awareness` | Lesson 3 — gas cost math |
| `all` | Print every lesson |
| `mistakes` | Show recorded mistakes and learned lessons |
| `record <cat>\|<desc>\|<lesson>\|<gas>\|<pl>` | Log a mistake |
| `suggestions` | Get warnings based on past mistakes in a category |
| `quit` | Exit |

## The memory system

Mistakes are stored in `ai_memory.json` and survive between sessions. On
each run the program loads them and can warn you before you repeat a
category of error.

Record a mistake:

```
record gas|Estimated 0.02 ETH, actual 0.11 ETH|Estimate gas right before submit, add 3x headroom|0.11|-18.50
```

Then ask for warnings on that category:

```
suggestions
> gas
⚠️ Remember 1 similar past mistake(s):
1. Estimated 0.02 ETH, actual 0.11 ETH
   → Lesson: Estimate gas right before submit, add 3x headroom
   → Gas cost: 0.1100 ETH equivalent
```

The store keeps the last 50 mistakes and last 20 unique lessons, so it
stays readable rather than growing forever.

## The FlashArb program (real flash loans, real code)

The learning framework above is the safe part. The `contracts/` and `src/`
directories are the real thing: a flash loan arbitrage receiver that compiles
and deploys to any EVM chain, plus a scanner that reads live DEX reserves and
only fires a transaction when the expected profit clears the gas cost with
margin.

Quick reference:

```
npm install
npm run build        # compile contracts/FlashArb.sol -> artifacts/FlashArb.json
npm run test         # build + offline pricing checks
npm run scan         # read-only scan of mainnet (needs MAINNET_RPC_URL)
```

Commands:

```
node src/run.js scan     --network mainnet --base USDC --quote WETH
node src/run.js simulate --contract 0x... --network sepolia --base USDC --quote WETH
node src/run.js execute  --contract 0x... --network sepolia --base USDC --quote WETH --yes
```

What makes it safe to experiment with:

- **Two gates.** The off-chain scanner refuses to send unless expected profit
  is at least `2x` the gas burned. The contract itself reverts unless
  `profit >= minProfit`, so a stale price or a bad quote costs only gas, never
  principal. Aave's flash loan then reverts too, so the loan is never taken.
- **Dry-run first.** `scan` and `simulate` need no key and no deployed contract.
  `execute` requires `--yes` and a successful simulation.
- **Testnet-first.** Sepolia addresses ship pre-configured (Aave V3 pool +
  test tokens). The Sepolia DEX list is deliberately empty; add the DEX you
  actually deploy against rather than trusting a fabricated router address.
- **The math is verified against live chain data.** The scan reads real
  reserves and the Aave premium (`FLASHLOAN_PREMIUM_TOTAL`, 0.05%).

Be honest with yourself before running it: in practice these spreads are taken
within a single block by bots with better latency. Expect to see "no
profitable route" almost every time. That is the normal result, not a bug.

## If you want to go further

The honest path is to build and test a strategy **on a testnet** before
risking anything:

1. Get testnet ETH from a faucet (Sepolia).
2. Write the Solidity contract against a real flash loan provider's
   interface — Aave V3 `flashLoanSimple`, Balancer, or Uniswap V3 flash.
3. Deploy to the testnet and run the full borrow → swap → repay cycle.
4. Measure the real gas used and compare it against the cost model in
   lesson 3.
5. Only then consider whether the edge survives mainnet fees.

Start with the [Aave V3 flash loan docs](https://aave.com/docs/aave-v3/guides/flash-loans)
and [ERC-3156](https://ercs.ethereum.org/ERCS/erc-3156) for the standard
interface.
