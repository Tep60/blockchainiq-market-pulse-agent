import {
  BRIEF_AMOUNT_ATOMIC,
  DEFAULT_DAILY_BUDGET_USD,
  DEFAULT_MAX_USDC_PER_CALL,
} from "./constants.js";
import { ConfigError } from "./errors.js";
import { usdToAtomic } from "./money.js";

export type ClientConfig = {
  /** 0x-prefixed private key, or undefined when only dry-run / free calls are needed. */
  privateKey?: `0x${string}`;
  maxAmountAtomic: bigint;
  dailyBudgetAtomic: bigint;
  /** When false, a payment payload may be built and signed but is never sent. */
  pay: boolean;
};

function parseUsd(name: string, raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new ConfigError(`${name} must be a non-negative number, got ${JSON.stringify(raw)}`);
  }
  return value;
}

function parsePrivateKey(raw: string | undefined): `0x${string}` | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (trimmed === "") return undefined;
  const hex = trimmed.startsWith("0x") || trimmed.startsWith("0X") ? trimmed.slice(2) : trimmed;
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new ConfigError("AGENT_PRIVATE_KEY must be 32 bytes of hex (optionally 0x-prefixed)");
  }
  return `0x${hex}` as `0x${string}`;
}

function parsePayFlag(raw: string | undefined): boolean {
  if (raw === undefined) return false;
  const v = raw.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

/**
 * Read config from process.env. Never logs or returns the key in error messages
 * beyond confirming it is present or missing.
 */
export function configFromEnv(env: NodeJS.ProcessEnv = process.env): ClientConfig {
  const maxUsd = parseUsd("MAX_USDC_PER_CALL", env.MAX_USDC_PER_CALL, DEFAULT_MAX_USDC_PER_CALL);
  const dailyUsd = parseUsd("DAILY_BUDGET_USD", env.DAILY_BUDGET_USD, DEFAULT_DAILY_BUDGET_USD);
  const maxAmountAtomic = usdToAtomic(maxUsd);
  const dailyBudgetAtomic = usdToAtomic(dailyUsd);
  if (maxAmountAtomic < BRIEF_AMOUNT_ATOMIC) {
    throw new ConfigError(
      `MAX_USDC_PER_CALL is below the brief price of $0.01; a brief call would always be refused`,
    );
  }
  if (dailyBudgetAtomic < BRIEF_AMOUNT_ATOMIC) {
    throw new ConfigError(`DAILY_BUDGET_USD is below the brief price of $0.01`);
  }
  return {
    privateKey: parsePrivateKey(env.AGENT_PRIVATE_KEY),
    maxAmountAtomic,
    dailyBudgetAtomic,
    pay: parsePayFlag(env.PAY),
  };
}

export function requirePrivateKey(config: ClientConfig, action: string): `0x${string}` {
  if (!config.privateKey) {
    throw new ConfigError(
      `AGENT_PRIVATE_KEY is required to ${action}. Set it in the environment, never in the repository.`,
    );
  }
  return config.privateKey;
}
