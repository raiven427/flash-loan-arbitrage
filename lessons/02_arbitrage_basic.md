# Lesson 2: Arbitrage Concept (Educational Only)

## What is Arbitrage?

Arbitrage is the practice of exploiting price differences for the 
same asset across different markets.

## Simple Example

| Market | Price | Action |
|--------|-------|--------|
| Uniswap V3 | $100.00 | Buy here |
| SushiSwap | $100.50 | Sell there |

**Potential profit**: $0.50 per token

## The Harsh Reality

Arbitrage only works when:

```
Price difference > (Flash loan fee + Gas fees + DEX fees + Price impact)
```

## Math Example (Borrow 1000 tokens)

```
1. Borrow 1000 tokens via flash loan
2. Buy on Uniswap V3: -$100,000
3. Sell on SushiSwap: +$100,500
4. Gross profit: +$500
5. Minus flash loan fee (0.09%): -$900
6. Minus gas fees: ~-$20
7. NET: -$420 ❌ LOSS
```

## Key Costs Often Ignored by Beginners

| Cost | Typical Rate | Impact on 1000-token trade |
|------|-------------|----------------------------|
| Flash loan fee | 0.09% | -$900 |
| Uniswap V3 swap fee | 0.30% | -$300 |
| SushiSwap swap fee | 0.30% | -$300 |
| Price impact (slippage) | Variable | Can be significant |
| Gas fees | $5-50+ | -$20 (avg) |
| **Total costs** | | **-$1,520 to -$1,720** |
| **Gross profit** | | **+$500** |
| **NET RESULT** | | ****-$1,020 to -$1,220 ❌** |

## When Does Arbitrage Actually Work?

Arbitrage becomes profitable when:

1. **Large loan amounts** — e.g., $100,000+ borrow
2. **Significant price differences** — > 1-2% typically
3. **Low gas network** — off-peak hours, Layer 2 solutions
4. **Low fee protocols** — some have reduced fees
5. **Minimal price impact** — large liquidity pools

## Common Arbitrage Mistakes (Record These!)

- ❌ Not calculating total costs before executing
- ❌ Assuming price differences will last the transaction duration
- ❌ Underestimating gas costs during network congestion
- ❌ Ignoring price impact from large trades
- ❌ Not accounting for DEX trading fees on BOTH sides
- ❌ Trying arbitrage with small amounts (profit < costs)
- ❌ Using mainnet without testnet experimentation first