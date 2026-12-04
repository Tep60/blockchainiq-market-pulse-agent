import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { BriefResponse, SampleResponse } from "../src/client.js";
import { composeMarketPulse } from "../src/pulse.js";
import { loadFixture } from "./helpers.js";

describe("composeMarketPulse", () => {
  it("composes a briefing with risk level, tones and the free Bitcoin sample", () => {
    const brief = loadFixture<BriefResponse>("brief-data.json");
    const sample = loadFixture<SampleResponse>("sample.json");
    const pulse = composeMarketPulse(brief, sample);
    assert.equal(pulse.riskLevel, "high");
    assert.equal(pulse.coins.length, 4);
    assert.equal(pulse.coins.find((c) => c.symbol === "ETH")?.tone, "down");
    assert.equal(pulse.coins.find((c) => c.symbol === "SOL")?.tone, "up");
    assert.equal(pulse.coins.find((c) => c.symbol === "BTC")?.tone, "flat");
    assert.equal(pulse.coins.find((c) => c.symbol === "XRP")?.tone, "flat");
    assert.ok(pulse.bitcoinNetwork);
    assert.equal(pulse.bitcoinNetwork!.transactions, sample.data.transactions.value);
    assert.match(pulse.summary, /Producer Price Index/);
    assert.match(pulse.summary, /not investment advice/i);
    assert.match(pulse.summary, /Bitcoin network/);
  });

  it("marks risk as low when there are no flags or high-importance events", () => {
    const brief = loadFixture<BriefResponse>("brief-data.json");
    brief.data.flags = [];
    brief.data.events = [{ date: "2026-10-11", title: "Quiet print", importance: 1 }];
    const pulse = composeMarketPulse(brief);
    assert.equal(pulse.riskLevel, "low");
    assert.equal(pulse.bitcoinNetwork, undefined);
  });
});
