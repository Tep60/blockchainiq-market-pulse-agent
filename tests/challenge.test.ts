import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodePaymentRequiredHeader } from "@x402/core/http";
import { decodePaymentRequired } from "../src/challenge.js";
import { briefChallenge } from "./helpers.js";

describe("decodePaymentRequired", () => {
  it("round-trips the fixture through the official header codec", () => {
    const original = briefChallenge();
    const header = encodePaymentRequiredHeader(original);
    const headers = new Headers({ "PAYMENT-REQUIRED": header });
    const decoded = decodePaymentRequired(headers);
    assert.equal(decoded.x402Version, 2);
    assert.equal(decoded.resource.url, original.resource.url);
    assert.equal(decoded.accepts.length, original.accepts.length);
    const base = decoded.accepts.find((a) => a.network === "eip155:8453");
    assert.ok(base);
    assert.equal(base!.amount, "10000");
  });

  it("throws a PaymentGuardError when the header is missing", () => {
    assert.throws(() => decodePaymentRequired(new Headers()), /PAYMENT-REQUIRED header is missing/);
  });
});
