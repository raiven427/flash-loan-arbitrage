/**
 * Network, token and DEX configuration.
 *
 * All addresses are public protocol deployments. Mainnet carries the canonical
 * Uniswap V2 / SushiSwap / Aave V3 addresses. Sepolia ships with real Aave V3
 * addresses and Aave test tokens, but its DEX list is deliberately empty:
 * Sepolia has no canonical Uniswap V2 deployment, and inventing a router
 * address would point your transaction at an address with no code.
 */

require("dotenv").config();

const NETWORKS = {
  mainnet: {
    chainId: 1,
    pool: "0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2",
    rpcEnv: "MAINNET_RPC_URL",
    explorer: "https://etherscan.io",
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
      DAI: { address: "0x6B175474E89094C44Da98b954EedeAC495271d0F", decimals: 18 },
      WETH: { address: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", decimals: 18 },
    },
    dexs: {
      uniswap_v2: {
        router: "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D",
        factory: "0x5C69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6f",
      },
      sushiswap: {
        router: "0xd9e1cE17f2641f24aE83637ab66a2cca9C378B9F",
        factory: "0xC0AEe478e3658e2610c5F7A4A2E1777cE9e4f2Ac",
      },
    },
  },

  sepolia: {
    chainId: 11155111,
    pool: "0x6Ae43d3271ff6888e7Fc43Fd7321a503ff738951",
    rpcEnv: "SEPOLIA_RPC_URL",
    explorer: "https://sepolia.etherscan.io",
    tokens: {
      USDC: { address: "0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8", decimals: 6 },
      USDT: { address: "0xaA8E23Fb1079EA71e0a56F48a2aA51851D8433D0", decimals: 6 },
      DAI: { address: "0xFF34B3d4Aee8ddCd6F9AFFFB6Fe49bD371b8a357", decimals: 18 },
      WETH: { address: "0xC558DBdd856501FCd9aaF1E62eae57A9F0629a3c", decimals: 18 },
    },
    // Add the DEX you actually deploy against, e.g.
    //   some_v2_fork: { router: "0x...", factory: "0x..." }
    dexs: {},
  },
};

function getNetwork(name) {
  const network = NETWORKS[name];
  if (!network) {
    throw new Error(
      `Unknown network "${name}". Choose from: ${Object.keys(NETWORKS).join(", ")}`,
    );
  }
  return { ...network, name };
}

function getRpcUrl(network) {
  const url = (process.env[network.rpcEnv] || "").trim();
  if (!url) {
    throw new Error(
      `Missing ${network.rpcEnv}. Copy .env.example to .env and set it, e.g.\n` +
        `  ${network.rpcEnv}=https://ethereum-sepolia-rpc.publicnode.com`,
    );
  }
  return url;
}

function getToken(network, symbol) {
  const key = String(symbol).toUpperCase();
  const token = network.tokens[key];
  if (!token) {
    throw new Error(
      `Token ${key} not configured for ${network.name}. ` +
        `Known: ${Object.keys(network.tokens).join(", ")}`,
    );
  }
  return { ...token, symbol: key };
}

module.exports = { NETWORKS, getNetwork, getRpcUrl, getToken };
