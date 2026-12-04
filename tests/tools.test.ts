import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generatePrivateKey } from "viem/accounts";
import { configFromEnv } from "../src/config.js";
import { createBlockchainIqTools } from "../src/tools.js";

describe("createBlockchainIqTools", () => {
  it("exports the four Vercel AI SDK tools", () => {
    const tools = createBlockchainIqTools({
      config: configFromEnv({}),
      pay: false,
    });
    assert.deepEqual(Object.keys(tools).sort(), [
      "blockchainiqBrief",
      "blockchainiqCatalog",
      "blockchainiqMarketPulse",
      "blockchainiqSample",
    ]);
  });

  it("dry-runs the brief tool against the live 402 without paying", async () => {
    const tools = createBlockchainIqTools({
      pay: false,
      privateKey: generatePrivateKey(),
      config: configFromEnv({ PAY: "0" }),
    });
    const result = await tools.blockchainiqBrief.execute!({}, { messages: [], toolCallId: "test" } as never);
    assert.equal((result as { mode: string }).mode, "dry-run");
    assert.equal((result as { amount: string }).amount, "$0.01");
    assert.equal((result as { signed: boolean }).signed, true);
  });
});
