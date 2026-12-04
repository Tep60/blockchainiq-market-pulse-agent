import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BRIEF_AMOUNT_ATOMIC, BRIEF_URL, SELLER_PAY_TO } from "../src/constants.js";
import { PaymentGuardError } from "../src/errors.js";
import {
  BRIEF_PINS,
  assertSafeToPay,
  assertWithinBudget,
  emptyLedger,
  recordSigned,
  selectPinnedOption,
} from "../src/guard.js";
import { briefChallenge } from "./helpers.js";

describe("assertSafeToPay", () => {
  it("accepts the live brief 402 fixture and selects the Base USDC rail", () => {
    const challenge = briefChallenge();
    const selected = assertSafeToPay(challenge);
    assert.equal(selected.network, "eip155:8453");
    assert.equal(selected.amount, "10000");
    assert.equal(selected.payTo.toLowerCase(), SELLER_PAY_TO.toLowerCase());
    assert.equal(selected.asset.toLowerCase(), BRIEF_PINS.asset.toLowerCase());
    assert.equal(selected.scheme, "exact");
  });

  it("rejects a challenge for a different resource URL", () => {
    const challenge = briefChallenge();
    challenge.resource.url = "https://evil.example/api/x402/v1/brief";
    assert.throws(() => assertSafeToPay(challenge), PaymentGuardError);
  });

  it("rejects a swapped payTo on the Base option", () => {
    const challenge = briefChallenge();
    const base = challenge.accepts.find((a) => a.network === "eip155:8453")!;
    base.payTo = "0x000000000000000000000000000000000000dEaD";
    assert.throws(() => assertSafeToPay(challenge), /No acceptable payment option|pinned/);
  });

  it("rejects an amount above the cap", () => {
    const challenge = briefChallenge();
    const selected = selectPinnedOption(challenge.accepts);
    selected.amount = "20000";
    assert.throws(
      () => assertSafeToPay(challenge, BRIEF_PINS, selected),
      /does not match the expected price|exceeds per-call cap/,
    );
  });

  it("rejects an amount that does not match the expected brief price", () => {
    const challenge = briefChallenge();
    const selected = selectPinnedOption(challenge.accepts);
    selected.amount = "9999";
    const pins = { ...BRIEF_PINS, maxAmount: 20_000n, expectedAmount: BRIEF_AMOUNT_ATOMIC };
    assert.throws(() => assertSafeToPay(challenge, pins, selected), /does not match the expected price/);
  });

  it("rejects a wrong USDC contract", () => {
    const challenge = briefChallenge();
    const base = challenge.accepts.find((a) => a.network === "eip155:8453")!;
    base.asset = "0x0000000000000000000000000000000000000001";
    assert.throws(() => assertSafeToPay(challenge), /No acceptable payment option/);
  });

  it("rejects a wrong x402 version", () => {
    const challenge = briefChallenge();
    challenge.x402Version = 1;
    assert.throws(() => assertSafeToPay(challenge), /Unsupported x402 version/);
  });

  it("treats a trailing slash on the resource URL as the same resource", () => {
    const challenge = briefChallenge();
    challenge.resource.url = `${BRIEF_URL}/`;
    assert.doesNotThrow(() => assertSafeToPay(challenge));
  });
});

describe("budget and one-payment rule", () => {
  it("allows a first $0.01 payment under a $0.10 budget", () => {
    const ledger = emptyLedger();
    assert.doesNotThrow(() => assertWithinBudget(ledger, 10_000n, 100_000n));
  });

  it("refuses a second payment in the same task", () => {
    const ledger = recordSigned(emptyLedger(), 10_000n);
    assert.throws(() => assertWithinBudget(ledger, 10_000n, 100_000n), /Only one payment/);
  });

  it("refuses a payment that would exceed the daily budget", () => {
    const ledger = emptyLedger();
    assert.throws(() => assertWithinBudget(ledger, 10_000n, 5_000n), /daily budget/);
  });
});
