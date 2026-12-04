import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { configFromEnv } from "../src/config.js";
import { ConfigError } from "../src/errors.js";

describe("configFromEnv", () => {
  it("defaults to dry-run with a $0.01 cap and $0.10 daily budget", () => {
    const config = configFromEnv({});
    assert.equal(config.pay, false);
    assert.equal(config.privateKey, undefined);
    assert.equal(config.maxAmountAtomic, 10_000n);
    assert.equal(config.dailyBudgetAtomic, 100_000n);
  });

  it("accepts a 0x-prefixed 32-byte key without echoing it", () => {
    const key = "0x" + "11".repeat(32);
    const config = configFromEnv({ AGENT_PRIVATE_KEY: key });
    assert.equal(config.privateKey, key);
  });

  it("rejects a short key", () => {
    assert.throws(() => configFromEnv({ AGENT_PRIVATE_KEY: "0xabcd" }), ConfigError);
  });

  it("rejects a cap below the brief price", () => {
    assert.throws(() => configFromEnv({ MAX_USDC_PER_CALL: "0.001" }), ConfigError);
  });
});
