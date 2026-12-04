/**
 * Pinned seller terms for Blockchain IQ's x402 API.
 * These are cross-checked against both the free catalogue and each 402
 * challenge. A challenge that disagrees is refused before anything is signed.
 */
export const ORIGIN = "https://www.blockchainiq.co";
export const CATALOG_PATH = "/api/x402/v1";
export const SAMPLE_PATH = "/api/x402/v1/sample";
export const BRIEF_PATH = "/api/x402/v1/brief";

export const CATALOG_URL = `${ORIGIN}${CATALOG_PATH}`;
export const SAMPLE_URL = `${ORIGIN}${SAMPLE_PATH}`;
export const BRIEF_URL = `${ORIGIN}${BRIEF_PATH}`;
export const AGENT_INDEX_URL = `${ORIGIN}/agent-index.json`;

/** Base mainnet (CAIP-2). The only network this client will pay on. */
export const BASE_NETWORK = "eip155:8453" as const;

/** Official USDC on Base. */
export const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

/**
 * Blockchain IQ payout wallet, advertised in the catalogue paymentRails
 * and in every live 402 for brief (verified 2026-11-29).
 */
export const SELLER_PAY_TO = "0x617dA9383fbA67e86137BC4924b8b7E400fB7C9e";

/** Price of GET /brief, in USDC atomic units (6 decimals): $0.01. */
export const BRIEF_AMOUNT_ATOMIC = 10_000n;

/** Default per-call cap: only the brief price. */
export const DEFAULT_MAX_USDC_PER_CALL = 0.01;

/** Default process-daily budget, in USD. Keep the later paid test under $0.10. */
export const DEFAULT_DAILY_BUDGET_USD = 0.1;

export const USDC_DECIMALS = 6;
export const X402_VERSION = 2;
export const SCHEME_EXACT = "exact";

export const TERMS_URL = `${ORIGIN}/terms`;
export const DISCLAIMER = "Market data and analysis, not investment advice.";
