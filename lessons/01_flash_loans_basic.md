# Lesson 1: How Flash Loans Work

## What is a Flash Loan?

A flash loan is a type of uncollateralized loan that must be repaid 
within the **same blockchain transaction**.

## Key Properties

✅ **No upfront collateral** required
✅ **Must repay before transaction ends**
✅ **If repayment fails**: entire transaction reverts to state before borrow
✅ **Small fee** (typically 0.09-0.3%) is charged by the lender

## Why "Atomic"?

Blockchain transactions are **atomic** — meaning either every operation 
succeeds, or **none** of them do.

Flash loans exploit this property by bundling:
1. **Borrow** assets from a lending pool
2. **Use** the assets for some operation
3. **Repay** the loan + fee

All within ONE transaction. If step 3 fails, the whole thing reverts.

## The Reality Check ⚠️

**Most beginners lose money** on flash loans. Why?

| Cost Factor | Typical Impact |
|-------------|----------------|
| Flash loan fee | 0.09-0.3% of borrowed amount |
| Gas fees | $5-50+ (depends on network congestion) |
| Price impact | Your trades move the price against you |
| Competition | Bots can front-run your transactions |

## Example: Why Arbitrage Isn't Free

```
Borrow 1000 tokens → Buy on DEX A → Sell on DEX B → Repay loan
```

| Step | Amount | Notes |
|------|--------|-------|
| Borrow | 1000 tokens | Via flash loan |
| Buy on DEX A | -$100,000 | 1000 × $100 |
| Sell on DEX B | +$100,500 | Price difference |
| **Gross profit** | **+$500** | Before costs |
| Flash loan fee (0.09%) | -$900 | 0.09% × $1000 |
| Gas fees | -$20 | Varies by network |
| **NET RESULT** | **-$420** | **LOSS** |

## Teaching Points

1. **Price differences must exceed ALL costs** (fee + gas + DEX fees + impact)
2. **Gas costs can exceed potential profit** — this is the #1 beginner mistake
3. **Always test on testnets** (Sepolia, Goerli) before mainnet
4. **Start with small amounts** to understand the mechanics
5. **Track your gas costs** religiously — record them in your learning log

## Common Beginner Mistakes (Record These!)

- ❌ Not calculating gas costs before borrowing
- ❌ Assuming price differences will persist through the transaction
- ❌ Not accounting for DEX trading fees (usually 0.3% per swap)
- ❌ Forgetting the flash loan protocol fee
- ❌ Trying complex multi-step strategies without understanding basics first