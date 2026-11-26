// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * FlashArb — a flash-loan arbitrage receiver for Aave V3.
 *
 * The contract borrows `asset` from Aave, runs a caller-supplied route of
 * Uniswap-V2-style swaps, and repays the loan plus premium in the same
 * transaction.
 *
 * THE SAFETY RAIL: before returning, it requires
 *
 *     finalBalance >= amountOwed + minProfit
 *
 * If that fails the whole transaction reverts. Aave's flash loan then also
 * reverts, so the borrowed principal is never actually spent. A wrong gas
 * estimate or a stale price costs you only the gas, never the principal.
 *
 * The route must begin and end in the borrowed asset, because the loan is
 * repaid in the same token it was borrowed in.
 */

interface IPool {
    function flashLoanSimple(
        address receiverAddress,
        address asset,
        uint256 amount,
        bytes calldata params,
        uint16 referralCode
    ) external;
}

interface IERC20 {
    function balanceOf(address account) external view returns (uint256);
    function approve(address spender, uint256 amount) external returns (bool);
    function allowance(address owner, address spender) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
}

interface IUniswapV2Router02 {
    function swapExactTokensForTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external returns (uint256[] memory amounts);
}

contract FlashArb {
    struct Hop {
        address router;
        address tokenIn;
        address tokenOut;
        uint256 minOut;
    }

    address public immutable POOL;
    address public owner;
    bool private locked;

    event ArbExecuted(
        address indexed asset,
        uint256 borrowed,
        uint256 premium,
        uint256 profit
    );

    error NotPool();
    error NotSelf();
    error NotOwner();
    error Reentrant();
    error EmptyRoute();
    error RouteMustEndInBorrowedAsset();
    error SwapProducedNothing();
    error Unprofitable(uint256 balance, uint256 required);

    constructor(address pool) {
        require(pool != address(0), "pool is zero");
        POOL = pool;
        owner = msg.sender;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    /**
     * Kick off the cycle. Only the owner may start it, so nobody can use this
     * contract's allowance or storage for their own route.
     *
     * @param asset      token to borrow, e.g. USDC
     * @param amount     amount in the token's smallest unit
     * @param hops       swap route, first tokenIn must be `asset`
     * @param minProfit  minimum acceptable profit, in `asset` units
     */
    function run(
        address asset,
        uint256 amount,
        Hop[] calldata hops,
        uint256 minProfit
    ) external onlyOwner {
        require(amount > 0, "amount is zero");
        if (hops.length == 0) revert EmptyRoute();
        if (hops[0].tokenIn != asset) revert RouteMustEndInBorrowedAsset();
        if (hops[hops.length - 1].tokenOut != asset) {
            revert RouteMustEndInBorrowedAsset();
        }

        IPool(POOL).flashLoanSimple(
            address(this),
            asset,
            amount,
            abi.encode(hops, minProfit),
            0
        );
    }

    /**
     * Called by the Aave Pool after it has transferred `amount` of `asset`
     * to this contract. Must repay `amount + premium` before returning true.
     */
    function executeOperation(
        address asset,
        uint256 amount,
        uint256 premium,
        address initiator,
        bytes calldata params
    ) external returns (bool) {
        if (msg.sender != POOL) revert NotPool();
        if (initiator != address(this)) revert NotSelf();
        if (locked) revert Reentrant();
        locked = true;

        (Hop[] memory hops, uint256 minProfit) = abi.decode(
            params,
            (Hop[], uint256)
        );

        for (uint256 i = 0; i < hops.length; i++) {
            Hop memory hop = hops[i];

            uint256 amountIn = IERC20(hop.tokenIn).balanceOf(address(this));
            if (amountIn == 0) revert SwapProducedNothing();

            _safeApprove(hop.tokenIn, hop.router, amountIn);

            address[] memory path = new address[](2);
            path[0] = hop.tokenIn;
            path[1] = hop.tokenOut;

            IUniswapV2Router02(hop.router).swapExactTokensForTokens(
                amountIn,
                hop.minOut,
                path,
                address(this),
                block.timestamp
            );
        }

        uint256 owed = amount + premium;
        uint256 balance = IERC20(asset).balanceOf(address(this));

        // The safety rail. Reverts the entire cycle if the route did not clear
        // the loan, the premium, and the caller's minimum profit.
        if (balance < owed + minProfit) {
            revert Unprofitable(balance, owed + minProfit);
        }

        _safeApprove(asset, POOL, owed);

        locked = false;
        emit ArbExecuted(asset, amount, premium, balance - owed);
        return true;
    }

    /**
     * Some tokens (USDT being the classic) revert if you set a non-zero
     * allowance over an existing non-zero allowance. Zero it first.
     */
    function _safeApprove(address token, address spender, uint256 amount) internal {
        uint256 current = IERC20(token).allowance(address(this), spender);
        if (current != 0 && current != amount) {
            require(IERC20(token).approve(spender, 0), "approve reset failed");
        }
        require(IERC20(token).approve(spender, amount), "approve failed");
    }

    /// Owner can hand off control; needed if you rotate wallets.
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "zero owner");
        owner = newOwner;
    }

    /// Recover tokens left behind by a failed or partial run.
    function sweep(address token, address to, uint256 amount) external onlyOwner {
        require(to != address(0), "zero recipient");
        require(IERC20(token).transfer(to, amount), "transfer failed");
    }
}
