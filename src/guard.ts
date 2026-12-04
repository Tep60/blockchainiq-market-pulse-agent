import type { PaymentRequired, PaymentRequirements } from "@x402/core/types";
import {
  BASE_NETWORK,
  BASE_USDC,
  BRIEF_AMOUNT_ATOMIC,
  BRIEF_URL,
  SCHEME_EXACT,
  SELLER_PAY_TO,
  X402_VERSION,
} from "./constants.js";
import { PaymentGuardError } from "./errors.js";
import { formatUsdc, sameAddress, sameResourceUrl } from "./money.js";

export type GuardPins = {
  resourceUrl: string;
  network: `${string}:${string}`;
  asset: string;
  payTo: string;
  /** Exact atomic amount required for this resource, if known (brief = 10000). */
  expectedAmount?: bigint;
  /** Refuse any selected amount above this cap. */
  maxAmount: bigint;
};

export const BRIEF_PINS: GuardPins = {
  resourceUrl: BRIEF_URL,
  network: BASE_NETWORK,
  asset: BASE_USDC,
  payTo: SELLER_PAY_TO,
  expectedAmount: BRIEF_AMOUNT_ATOMIC,
  maxAmount: BRIEF_AMOUNT_ATOMIC,
};

export function isPinnedBaseUsdc(req: PaymentRequirements, pins: GuardPins = BRIEF_PINS): boolean {
  return (
    req.scheme === SCHEME_EXACT &&
    req.network === pins.network &&
    sameAddress(req.asset, pins.asset) &&
    sameAddress(req.payTo, pins.payTo)
  );
}

export function selectPinnedOption(
  accepts: PaymentRequirements[],
  pins: GuardPins = BRIEF_PINS,
): PaymentRequirements {
  const match = accepts.find((req) => isPinnedBaseUsdc(req, pins));
  if (!match) {
    const offered = accepts
      .map((r) => `${r.scheme} ${r.network} ${r.asset} -> ${r.payTo} amount=${r.amount}`)
      .join("; ") || "(none)";
    throw new PaymentGuardError(
      `No acceptable payment option: need ${SCHEME_EXACT} ${pins.network} USDC ${pins.asset} to ${pins.payTo}. Offered: ${offered}`,
    );
  }
  return match;
}

/**
 * Check a 402 challenge and the option we would pay, against pinned seller terms.
 * Throws PaymentGuardError on the first mismatch. Nothing should be signed if this throws.
 */
export function assertSafeToPay(
  paymentRequired: PaymentRequired,
  pins: GuardPins = BRIEF_PINS,
  selected?: PaymentRequirements,
): PaymentRequirements {
  if (paymentRequired.x402Version !== X402_VERSION) {
    throw new PaymentGuardError(
      `Unsupported x402 version ${paymentRequired.x402Version}, expected ${X402_VERSION}`,
    );
  }
  if (!paymentRequired.resource?.url || !sameResourceUrl(paymentRequired.resource.url, pins.resourceUrl)) {
    throw new PaymentGuardError(
      `Resource URL mismatch: challenge has ${paymentRequired.resource?.url ?? "(missing)"}, expected ${pins.resourceUrl}`,
    );
  }
  if (!Array.isArray(paymentRequired.accepts) || paymentRequired.accepts.length === 0) {
    throw new PaymentGuardError("402 challenge has no payment options");
  }
  const option = selected ?? selectPinnedOption(paymentRequired.accepts, pins);
  if (!isPinnedBaseUsdc(option, pins)) {
    throw new PaymentGuardError(
      `Selected option is not the pinned Base USDC rail: ${option.network} ${option.asset} -> ${option.payTo}`,
    );
  }
  let amount: bigint;
  try {
    amount = BigInt(option.amount);
  } catch {
    throw new PaymentGuardError(`Non-integer payment amount: ${option.amount}`);
  }
  if (amount <= 0n) {
    throw new PaymentGuardError(`Payment amount must be positive, got ${option.amount}`);
  }
  if (amount > pins.maxAmount) {
    throw new PaymentGuardError(
      `Amount ${formatUsdc(amount)} exceeds per-call cap ${formatUsdc(pins.maxAmount)}`,
    );
  }
  if (pins.expectedAmount !== undefined && amount !== pins.expectedAmount) {
    throw new PaymentGuardError(
      `Amount ${formatUsdc(amount)} does not match the expected price ${formatUsdc(pins.expectedAmount)}`,
    );
  }
  if (option.maxTimeoutSeconds !== undefined && option.maxTimeoutSeconds <= 0) {
    throw new PaymentGuardError(`Invalid maxTimeoutSeconds: ${option.maxTimeoutSeconds}`);
  }
  return option;
}

export type SpendLedger = {
  dayUtc: string;
  spentAtomic: bigint;
  payments: number;
};

export function utcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function emptyLedger(now = new Date()): SpendLedger {
  return { dayUtc: utcDay(now), spentAtomic: 0n, payments: 0 };
}

export function assertWithinBudget(
  ledger: SpendLedger,
  nextAmount: bigint,
  dailyBudgetAtomic: bigint,
  now = new Date(),
): void {
  const today = utcDay(now);
  const spent = ledger.dayUtc === today ? ledger.spentAtomic : 0n;
  const payments = ledger.dayUtc === today ? ledger.payments : 0;
  if (payments >= 1) {
    throw new PaymentGuardError("Only one payment is allowed per task");
  }
  if (spent + nextAmount > dailyBudgetAtomic) {
    throw new PaymentGuardError(
      `Payment ${formatUsdc(nextAmount)} would exceed the daily budget ${formatUsdc(dailyBudgetAtomic)} (already signed ${formatUsdc(spent)} today)`,
    );
  }
}

export function recordSigned(ledger: SpendLedger, amount: bigint, now = new Date()): SpendLedger {
  const today = utcDay(now);
  if (ledger.dayUtc !== today) {
    return { dayUtc: today, spentAtomic: amount, payments: 1 };
  }
  return {
    dayUtc: today,
    spentAtomic: ledger.spentAtomic + amount,
    payments: ledger.payments + 1,
  };
}
