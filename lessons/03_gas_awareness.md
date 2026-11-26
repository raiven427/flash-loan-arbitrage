# Lesson 3: Gas Cost Awareness — The #1 Beginner Killer

## Why Gas Costs Matter More Than You Think

**Common beginner mistake**: Focusing on potential profit while 
ignoring gas costs. Result: Losing money on every transaction.

## Gas Cost Variables

| Factor | Effect on Cost |
|--------|----------------|
| **Network congestion** | High during volatility, low during quiet periods |
| **Transaction complexity** | More contract calls = more gas units |
| **Gas price (Gwei)** | You choose it; higher = faster confirmation |
| **Mainnet vs Layer 2** | Mainnet: $5-50+; L2: $0.01-0.50 typically |
| **Flash loan protocol** | Different protocols use different call patterns |

## Typical Flash Loan Gas Costs

| Strategy Complexity | Estimated Gas Cost |
|---------------------|---------------------|
| Simple 1-step arbitrage | 0.005 - 0.05 ETH |
| 2-3 step arbitrage | 0.05 - 0.15 ETH |
| Complex multi-protocol | 0.15 - 0.5+ ETH |
| During high congestion | Can exceed 1 ETH |

## The Golden Rule

```
NET PROFIT = Gross Profit - (Flash Loan Fee + Gas + DEX Fees + Price Impact)

If NET PROFIT <= 0, DO NOT EXECUTE.
```

## Worked Example

```
Borrow: 5,000 tokens
Price difference: $2.00 per token
Gross potential profit: $10,000
```

### Scenario A — cheap gas (0.05 ETH at $600/ETH)

| Item | Cost |
|------|------|
| Flash loan fee (0.09%) | -$90 |
| Gas | -$30 |
| DEX fees (0.30% both sides) | -$300 |
| Price impact | -$200 |
| **Total costs** | **-$620** |
| **Net profit** | **+$9,380** ✅ |

### Scenario B — gas spike (0.5 ETH at $600/ETH)

| Item | Cost |
|------|------|
| Flash loan fee (0.09%) | -$90 |
| Gas | -$300 |
| DEX fees | -$300 |
| Price impact | -$200 |
| **Total costs** | **-$890** |
| **Net profit** | **+$9,110** ✅ |

### Scenario C — thin opportunity (0.15% price difference, same gas)

```
Gross profit: 5000 tokens × $100 × 0.15% = $750
```

| Item | Cost |
|------|------|
| Flash loan fee (0.09%) | -$450 |
| Gas (0.1 ETH) | -$60 |
| DEX fees | -$300 |
| Price impact | -$200 |
| **Total costs** | **-$1,010** |
| **Net profit** | **-$260** ❌ |

**Teaching point**: A price difference that looks big in percentage
terms can still be smaller than the combined cost stack. Small edges
die on fees. This is the single most common way beginners lose money.

## Best Practices

1. **Estimate gas BEFORE borrowing.** Never discover the cost after.
2. **Test on testnets first** — Sepolia, Base Sepolia, Arbitrum Sepolia.
3. **Set a profit threshold** — e.g. require 2× expected gas cost.
4. **Prefer Layer 2** for small edges; mainnet only for large ones.
5. **Check gas conditions** before submitting.
6. **Record actual gas spent** after every attempt, successful or not.
   This is the data that makes the next attempt smarter.

## Common Gas Mistakes (Record These!)

- ❌ Estimating gas at one price, executing at a higher one
- ❌ Forgetting that a reverted transaction still burns gas
- ❌ Ignoring that failed attempts cost the same as successful ones
- ❌ Not leaving headroom for gas price spikes between estimate and execution
- ❌ Testing a strategy on mainnet instead of a testnet
