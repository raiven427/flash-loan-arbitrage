#!/usr/bin/env python3
"""
📚 EDUCATIONAL FLASH LOAN LEARNING FRAMEWORK

For learning purposes only. Not for real trading or profit generation.

This framework helps users understand flash loan mechanics and track
common patterns/mistakes to avoid in future learning sessions.

WARNING: Real flash loan trading can result in total loss of funds
due to gas costs, price changes, and protocol fees. Never start with
real capital.

STRUCTURE:
- lessons/: Educational modules about flash loan strategies
- logs/: Track attempted operations and outcomes
- ai_memory.json: Simple persistence of learned patterns
"""

import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

# Project root
PROJECT_ROOT = Path(__file__).parent
LESSONS_DIR = PROJECT_ROOT / "lessons"
LOGS_DIR = PROJECT_ROOT / "logs"
MEMORY_FILE = PROJECT_ROOT / "ai_memory.json"


def ensure_directories():
    """Create necessary directories if they don't exist."""
    LESSONS_DIR.mkdir(exist_ok=True)
    LOGS_DIR.mkdir(exist_ok=True)
    # Ensure memory file exists
    if not MEMORY_FILE.exists():
        MEMORY_FILE.write_text("{}")


class MistakeRecord:
    """Records a learning mistake for the AI to remember."""
    
    def __init__(self, category: str, description: str, lesson: str, 
                 gas_cost: float = 0, profit_loss: float = 0,
                 timestamp: str = None):
        self.category = category  # e.g., "arbitrage", "liquidation", "gas"
        self.description = description
        self.lesson = lesson  # What was learned
        self.gas_cost = gas_cost
        self.profit_loss = profit_loss
        self.timestamp = timestamp or datetime.now(timezone.utc).isoformat()
    
    def to_dict(self):
        return {
            "category": self.category,
            "description": self.description,
            "lesson": self.lesson,
            "gas_cost": self.gas_cost,
            "profit_loss": self.profit_loss,
            "timestamp": self.timestamp
        }
    
    @classmethod
    def from_dict(cls, data):
        return cls(
            category=data.get("category", "unknown"),
            description=data.get("description", ""),
            lesson=data.get("lesson", ""),
            gas_cost=data.get("gas_cost", 0),
            profit_loss=data.get("profit_loss", 0),
            timestamp=data.get("timestamp", "")
        )


class FlashLoanAI:
    """Simple AI that remembers mistakes and suggests avoidances."""
    
    def __init__(self):
        ensure_directories()
        self.memory = self._load_memory()
    
    def _load_memory(self):
        try:
            with open(MEMORY_FILE, "r") as f:
                return json.load(f)
        except (json.JSONDecodeError, FileNotFoundError):
            return {"mistakes": [], "lessons": []}
    
    def _save_memory(self):
        with open(MEMORY_FILE, "w") as f:
            json.dump(self.memory, f, indent=2)
    
    def record_mistake(self, category: str, description: str, lesson: str,
                       gas_cost: float = 0, profit_loss: float = 0):
        """Record a mistake the AI should remember."""
        mistake = MistakeRecord(
            category=category,
            description=description,
            lesson=lesson,
            gas_cost=gas_cost,
            profit_loss=profit_loss
        )
        
        mistakes = self.memory.get("mistakes", [])
        mistakes.append(mistake.to_dict())
        self.memory["mistakes"] = mistakes[-50:]  # Keep last 50
        
        # Also add to lessons if not already present
        lessons = self.memory.get("lessons", [])
        new_lesson = f"[{category}] {lesson}"
        if new_lesson not in lessons:
            lessons.append(new_lesson)
        self.memory["lessons"] = lessons[-20:]  # Keep last 20 unique lessons
        
        self._save_memory()
        print(f"💾 Recorded mistake: {category} - {lesson}")
    
    def get_relevant_lessons(self, category: str = None) -> list:
        """Get lessons relevant to a specific category or all lessons."""
        lessons = self.memory.get("lessons", [])
        if category:
            # Filter lessons matching category
            filtered = [l for l in lessons if f"[{category}]" in l]
            return filtered if filtered else lessons[:5]  # Return recent
        return lessons
    
    def get_similar_mistakes(self, category: str, description_keywords: list = None) -> list:
        """Find similar past mistakes to avoid repeating."""
        mistakes = self.memory.get("mistakes", [])
        similar = []
        
        for mistake in mistakes:
            if mistake["category"] == category:
                # Check if description contains similar keywords
                if description_keywords:
                    keywords = [kw.lower() for kw in description_keywords]
                    if any(kw in mistake["description"].lower() for kw in keywords):
                        similar.append(mistake)
                else:
                    similar.append(mistake)
        
        return similar[:10]  # Return up to 10 most recent
    
    def suggest_avoidances(self, proposed_action: str, category: str = None) -> str:
        """Generate warnings based on remembered mistakes."""
        similar = self.get_similar_mistakes(category or "general")
        
        if not similar:
            return "No similar mistakes found. Proceed with caution."
        
        warnings = [f"⚠️ Remember {len(similar)} similar past mistake(s):"]
        for i, mistake in enumerate(similar, 1):
            warnings.append(f"{i}. {mistake['description']}")
            warnings.append(f"   → Lesson: {mistake['lesson']}")
            if mistake['gas_cost'] > 0:
                warnings.append(f"   → Gas cost: {mistake['gas_cost']:.4f} ETH equivalent")
        
        return "\n".join(warnings)


# ============================================================
# EDUCATIONAL LESSONS
# ============================================================

def lesson_flash_loans_basic():
    """Lesson 1: How flash loans work fundamentally."""
    content = """
🎓 LESSON 1: How Flash Loans Work

A flash loan is a type of uncollateralized loan that must be 
repaid within the SAME blockchain transaction.

KEY PROPERTIES:
✅ No upfront collateral required
✅ Must repay before transaction ends
✅ If repayment fails: entire transaction reverts
✅ Small fee (typically 0.09-0.3%) is deducted

WHY IT'S ATOMIC:
Blockchain transactions are atomic = all succeed or all fail.
Flash loans exploit this: borrow + use + repay in one transaction.

REALITY CHECK:
- Gas fees must be covered by the profit you make
- Price can change during the transaction
- Competition from other bots can front-run you
- Most beginners lose money on gas fees alone
"""
    return content.strip()


def lesson_arbitrage_basic():
    """Lesson 2: Basic arbitrage concept (educational)."""
    content = """
🎓 LESSON 2: Arbitrage Concept (Educational ONLY)

Basic idea: Buy low on one DEX, sell high on another.

PRICE DIFFERENCE EXAMPLE:
- Token A on Uniswap V3: $100.00
- Token A on SushiSwap: $100.50
- Potential profit: $0.50 per token MINUS:

COSTS TO CONSIDER:
💸 Flash loan fee (e.g., 0.09% of borrowed amount)
💸 Gas fees (can be $5-50+ depending on network)
💸 DEX trading fees (typically 0.3% per swap)
💸 Price impact from your own trades

EXAMPLE MATH (borrow 1000 tokens):
1. Borrow 1000 tokens via flash loan
2. Buy on Uniswap: -$100,000
3. Sell on SushiSwap: +$100,500
4. Gross profit: $500
5. Minus flash loan fee (0.09%): -$900
6. Minus gas fees: ~-$20
7. NET: -$420 LOSS

TEACHING POINT: Arbitrage only works when price differences
exceed all combined costs. Many beginners miss this calculation.
"""
    return content.strip()


def lesson_gas_awareness():
    """Lesson 3: Gas cost awareness."""
    content = """
🎓 LESSON 3: Gas Cost Awareness

COMMON MISTAKE: Not accounting for gas costs properly.

GAS COST VARIABLES:
⛽ Network congestion (high during market volatility)
⛽ Transaction complexity (more steps = more gas)
⛽ Gas price (you choose in most cases)
⛽ Ethereum layer status (mainnet vs layer 2)

TYPICAL FLASH LOAN GAS COSTS:
- Simple arbitrage: 0.005 - 0.05 ETH
- Complex multi-step: 0.05 - 0.5 ETH
- During congestion: Can exceed 1 ETH

BEST PRACTICES:
1. Always estimate gas BEFORE borrowing
2. Test on testnets (Sepolia, Goerli) first
3. Have a minimum profit threshold (e.g., 2x gas cost)
4. Consider layer 2 solutions for lower costs
5. Monitor gas mempool conditions

REMEMBER: If gas costs exceed your potential profit,
the transaction should not be executed.
"""
    return content.strip()


# ============================================================
# PROFITABILITY CALCULATOR
# ============================================================

DEFAULT_FLASH_FEE_PCT = 0.09   # Aave V3 style flash loan premium
DEFAULT_DEX_FEE_PCT = 0.30     # typical Uniswap/Sushi swap fee, per swap
DEFAULT_SWAPS = 2              # buy on one DEX, sell on another
MIN_EDGE_MULTIPLE = 2.0        # require net profit >= 2x gas burned


def assess_trade(borrow_usd, spread_pct, gas_eth, eth_price_usd,
                 flash_fee_pct=DEFAULT_FLASH_FEE_PCT,
                 dex_fee_pct=DEFAULT_DEX_FEE_PCT,
                 impact_pct=0.0, swaps=DEFAULT_SWAPS):
    """Cost model for a flash-loan arbitrage round trip.

    borrow_usd     -- notional borrowed, in USD
    spread_pct     -- gross price edge, in percent (0.5 means 0.5%)
    gas_eth        -- expected gas for the whole transaction, in ETH
    eth_price_usd  -- ETH price in USD, to convert gas to dollars
    flash_fee_pct  -- flash loan premium, percent of borrowed amount
    dex_fee_pct    -- DEX swap fee, percent of volume, charged per swap
    impact_pct     -- slippage/price impact per swap, percent
    swaps          -- number of swaps in the round trip

    Returns a dict of the full cost breakdown plus verdict flags.
    Every percentage is expressed in percent, not as a fraction.
    """
    if borrow_usd <= 0:
        raise ValueError("borrow amount must be greater than zero")
    if eth_price_usd <= 0:
        raise ValueError("ETH price must be greater than zero")
    if spread_pct < 0:
        raise ValueError("price spread cannot be negative")
    if gas_eth < 0:
        raise ValueError("gas cost cannot be negative")
    if swaps < 1:
        raise ValueError("number of swaps must be at least 1")

    gross = borrow_usd * spread_pct / 100.0
    flash_fee = borrow_usd * flash_fee_pct / 100.0
    dex_fees = borrow_usd * dex_fee_pct / 100.0 * swaps
    impact = borrow_usd * impact_pct / 100.0 * swaps
    gas_usd = gas_eth * eth_price_usd

    total_costs = flash_fee + dex_fees + impact + gas_usd
    net = gross - total_costs

    # Percent of notional consumed by fees that scale with the loan size
    fixed_pct = flash_fee_pct + dex_fee_pct * swaps + impact_pct * swaps

    # Gas does not scale with loan size, so small trades cannot absorb it:
    # net > 0  <=>  borrow_usd * (spread - fixed_pct)/100 > gas_usd
    breakeven_borrow = None
    if spread_pct > fixed_pct:
        breakeven_borrow = gas_usd * 100.0 / (spread_pct - fixed_pct)

    return {
        "borrow_usd": borrow_usd,
        "spread_pct": spread_pct,
        "gross": gross,
        "flash_fee": flash_fee,
        "dex_fees": dex_fees,
        "impact": impact,
        "gas_usd": gas_usd,
        "gas_eth": gas_eth,
        "eth_price_usd": eth_price_usd,
        "total_costs": total_costs,
        "net": net,
        "profitable": net > 0,
        "breakeven_borrow": breakeven_borrow,
        "breakeven_spread_pct": fixed_pct + gas_usd / borrow_usd * 100.0,
        "margin_ratio": (net / gas_usd) if gas_usd > 0 else None,
    }


def format_assessment(r):
    """Render an assessment dict as a readable report."""
    lines = []
    lines.append("")
    lines.append("=" * 60)
    lines.append("💰 TRADE COST BREAKDOWN")
    lines.append("=" * 60)
    lines.append(f"Borrowed notional : ${r['borrow_usd']:>14,.2f}")
    lines.append(f"Price spread      : {r['spread_pct']:>14.4f}%")
    lines.append(f"Gas               : {r['gas_eth']:>14.6f} ETH")
    lines.append(f"ETH price         : ${r['eth_price_usd']:>14,.2f}")
    lines.append("-" * 60)
    lines.append(f"{'Gross profit':<26}{'':>8}${r['gross']:>14,.2f}")
    lines.append("")
    lines.append(f"{'  flash loan fee':<34}-${r['flash_fee']:>14,.2f}")
    lines.append(f"{'  DEX swap fees':<34}-${r['dex_fees']:>14,.2f}")
    lines.append(f"{'  price impact':<34}-${r['impact']:>14,.2f}")
    lines.append(f"{'  gas':<34}-${r['gas_usd']:>14,.2f}")
    lines.append(f"{'TOTAL COSTS':<34}-${r['total_costs']:>14,.2f}")
    lines.append("-" * 60)
    lines.append(f"{'NET':<34}${r['net']:>14,.2f}")
    lines.append("")

    if not r["profitable"]:
        lines.append(f"❌ LOSS. Do not execute. You are ${abs(r['net']):,.2f} short.")
    elif r["margin_ratio"] is not None and r["margin_ratio"] < MIN_EDGE_MULTIPLE:
        lines.append(
            f"⚠️  Profitable by ${r['net']:,.2f}, but that is only "
            f"{r['margin_ratio']:.2f}x the gas burned."
        )
        lines.append(
            f"   A gas spike or a worse fill wipes this out. "
            f"Target {MIN_EDGE_MULTIPLE:.0f}x gas or better."
        )
    else:
        ratio = r["margin_ratio"]
        suffix = f" ({ratio:.2f}x gas)" if ratio is not None else ""
        lines.append(f"✅ PROFITABLE by ${r['net']:,.2f}{suffix}.")

    lines.append("")
    lines.append(f"Break-even spread at this notional : {r['breakeven_spread_pct']:.4f}%")
    if r["breakeven_borrow"] is not None:
        lines.append(
            f"Break-even notional at this spread: "
            f"${r['breakeven_borrow']:,.2f}"
        )
    else:
        lines.append(
            "Break-even notional: impossible. The spread is smaller than "
            "the fees that scale with size, so borrowing more only loses more."
        )
    lines.append("=" * 60)
    return "\n".join(lines)


def _ask_float(prompt, default=None):
    """Prompt for a number, falling back to a default on blank input."""
    while True:
        suffix = f" [{default}]" if default is not None else ""
        raw = input(f"{prompt}{suffix}: ").strip()
        if not raw and default is not None:
            return default
        if not raw:
            continue
        try:
            return float(raw)
        except ValueError:
            print("  Please enter a number (e.g. 10000 or 0.5).")


def run_calculator(ai, args):
    """Entry point for the 'calc' command.

    Usage: calc [notional] [spread_pct] [gas_eth] [eth_price]
    Missing values are prompted for interactively.
    """
    flash_fee_pct = DEFAULT_FLASH_FEE_PCT
    dex_fee_pct = DEFAULT_DEX_FEE_PCT
    impact_pct = 0.0
    swaps = DEFAULT_SWAPS

    try:
        if args:
            if len(args) != 4:
                print("Usage: calc <notional_usd> <spread_pct> <gas_eth> <eth_price_usd>")
                print("   or just 'calc' for interactive prompts.")
                return
            borrow_usd, spread_pct, gas_eth, eth_price = (float(a) for a in args)
        else:
            print("\nEnter the trade details (blank = default).")
            borrow_usd = _ask_float("Borrowed notional in USD", 10000.0)
            spread_pct = _ask_float("Price spread in percent (0.5 = 0.5%)", 0.5)
            gas_eth = _ask_float("Gas cost in ETH", 0.05)
            eth_price = _ask_float("ETH price in USD", 3000.0)

            adv = input("Adjust fees/impact? [y/N]: ").strip().lower()
            if adv == "y":
                flash_fee_pct = _ask_float("Flash loan fee %", DEFAULT_FLASH_FEE_PCT)
                dex_fee_pct = _ask_float("DEX fee % per swap", DEFAULT_DEX_FEE_PCT)
                impact_pct = _ask_float("Price impact % per swap", 0.0)
                swaps = int(_ask_float("Number of swaps", DEFAULT_SWAPS))

        r = assess_trade(
            borrow_usd=borrow_usd,
            spread_pct=spread_pct,
            gas_eth=gas_eth,
            eth_price_usd=eth_price,
            flash_fee_pct=flash_fee_pct,
            dex_fee_pct=dex_fee_pct,
            impact_pct=impact_pct,
            swaps=swaps,
        )
    except ValueError as exc:
        print(f"\n❌ {exc}")
        return
    except (EOFError, KeyboardInterrupt):
        print("\nCalculator cancelled.")
        return

    print(format_assessment(r))

    if not r["profitable"]:
        try:
            answer = input("Record this as a mistake? [y/N]: ").strip().lower()
            if answer == "y":
                lesson = input("What is the lesson? ").strip() or "Recheck costs before executing"
                desc = (
                    f"${r['borrow_usd']:,.0f} notional at {r['spread_pct']:.4f}% spread "
                    f"lost ${abs(r['net']):,.2f}"
                )
                ai.record_mistake("calculator", desc, lesson, r["gas_eth"], r["net"])
        except (EOFError, KeyboardInterrupt):
            print("")
            return


# ============================================================
# INTERACTIVE LEARNING SESSION
# ============================================================

def run_learning_session(ai: FlashLoanAI):
    """Run an interactive educational session."""
    print("\n" + "="*60)
    print("📚 FLASH LOAN LEARNING SESSION")
    print("="*60)
    print("\nThis session will help you understand flash loan concepts.")
    print("Type 'lessons' to see available topics.")
    print("Type 'quit' to exit.\n")
    
    while True:
        try:
            raw = input("\n> ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nSession ended.")
            break
        command = raw.lower()
        
        if command in ['quit', 'exit', 'q']:
            print("\nGood luck with your learning! Remember:")
            print("- Start on testnets only")
            print("- Track your gas costs carefully")
            print("- Never trade with money you can't afford to lose")
            break
        
        elif command == 'lessons':
            print("\nAvailable lessons:")
            print("1. flash_loans_basic - How flash loans work")
            print("2. arbitrage_basic - Arbitrage concept")
            print("3. gas_awareness - Gas cost importance")
            print("4. all - Show all lessons")
            print("\nOther commands:")
            print("  calc <notional> <spread%> <gas_eth> <eth_price>  - cost calculator")
            print("  calc                                             - guided prompts")
            print("  mistakes / record / suggestions                  - memory system")
        
        elif command == 'flash_loans_basic':
            print(lesson_flash_loans_basic())
        
        elif command == 'arbitrage_basic':
            print(lesson_arbitrage_basic())
        
        elif command == 'gas_awareness':
            print(lesson_gas_awareness())
        
        elif command == 'all':
            print("\n" + "="*60)
            print("ALL LESSONS")
            print("="*60)
            print("\n" + lesson_flash_loans_basic())
            print("\n" + lesson_arbitrage_basic())
            print("\n" + lesson_gas_awareness())
        
        elif command == 'mistakes':
            show_mistakes(ai)
        
        elif command.startswith('record '):
            parts = raw[7:].split('|')
            if len(parts) >= 2:
                category = parts[0].strip()
                description = parts[1].strip()
                lesson = parts[2].strip() if len(parts) > 2 else ""
                gas_cost = float(parts[3]) if len(parts) > 3 and parts[3].replace('.', '', 1).isdigit() else 0
                profit_loss = float(parts[4]) if len(parts) > 4 and parts[4].replace('.', '', 1).isdigit() else 0
                ai.record_mistake(category, description, lesson, gas_cost, profit_loss)
                print(f"✅ Mistake recorded in category: {category}")
            else:
                print("Usage: record <category>|<description>|<lesson>|<gas_cost>|<profit_loss>")
        
        elif command == 'calc' or command.startswith('calc '):
            run_calculator(ai, raw.split()[1:])

        elif command == 'suggestions':
            cat = input("Enter category to check suggestions (or enter for all): ").strip() or None
            print("\n" + ai.suggest_avoidances("proposed action", cat))
        
        else:
            print("\nUnknown command. Type 'lessons' to see available options.")


def show_mistakes(ai: FlashLoanAI):
    """Show recorded mistakes and lessons."""
    mistakes = ai.memory.get("mistakes", [])
    lessons = ai.memory.get("lessons", [])
    
    print("\n" + "="*60)
    print("📝 RECORDED MISTAKES & LESSONS")
    print("="*60)
    
    if mistakes:
        print(f"\nTotal mistakes recorded: {len(mistakes)}")
        for i, m in enumerate(mistakes[-10:], 1):  # Show last 10
            print(f"\n{i}. [{m['category']}] {m['description']}")
            print(f"   Lesson: {m['lesson']}")
            if m['gas_cost'] > 0:
                print(f"   Gas cost: {m['gas_cost']:.4f}")
            if m['profit_loss'] != 0:
                print(f"   P/L: {m['profit_loss']:.2f}")
    else:
        print("\nNo mistakes recorded yet. Use 'record' command to add some.")
    
    if lessons:
        print(f"\nTotal lessons learned: {len(lessons)}")
        for i, l in enumerate(lessons[-5:], 1):  # Show last 5
            print(f"{i}. {l}")
    else:
        print("\nNo lessons recorded yet.")


# ============================================================
# MAIN ENTRY POINT
# ============================================================

def main():
    print("""
░██████╗░░█████╗░██████╗░███████╗██████╗░  ██████╗░░█████╗░██████╗░
██╔════╝░██╔══██╗██╔══██╗██╔════╝██╔══██╗  ██╔══██╗██╔══██╗██╔══██╗
██║░░███╗███████║██████╔╝█████╗░░██████╔╝  ██████╦╝███████║██████╔╝
██║░░╚██╗██╔══██║██╔══██╗██╔══╝░░██╔══██╗  ██╔══██╗██╔══██║██╔══██╗
╚██████╔╝██║░░██║██║░░██║███████╗██║░░██║  ██████╦╝██║░░██║██║░░██╗
░╚═════╝░╚═╝░░╚═╝╚═╝░░╚═╝╚══════╝╚═╝░░╚═╝  ╚═════╝░╚═╝░░╚═╝╚═╝░░╚═╝
    
EDUCATIONAL FLASH LOAN LEARNING FRAMEWORK
For learning purposes only - NOT for real trading
    """)
    
    ensure_directories()
    ai = FlashLoanAI()
    
    # Display initial lessons
    print("\n💡 Type 'lessons' to see available educational content.")
    print("💡 Type 'record' to log mistakes you learn about.\n")
    
    run_learning_session(ai)


if __name__ == "__main__":
    main()