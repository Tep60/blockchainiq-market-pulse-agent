import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { isEIP3009Payload } from "@x402/evm";
import {
  buildBriefPayment,
  buyBrief,
  confirmCataloguePins,
  fetchCatalog,
  fetchSample,
  inspectBrief,
} from "../src/client.js";
import { configFromEnv } from "../src/config.js";
import { BASE_NETWORK, BASE_USDC, BRIEF_URL, SELLER_PAY_TO } from "../src/constants.js";
import { formatUsdc } from "../src/money.js";

describe("live unpaid Blockchain IQ API", { timeout: 30_000 }, () => {
  it("fetches the free catalogue and confirms pinned brief terms", async () => {
    const catalog = await fetchCatalog();
    await confirmCataloguePins(catalog);
    const brief = catalog.data.find((r) => r.id === "brief");
    assert.ok(brief);
    assert.equal(brief!.price, "$0.01");
  });

  it("fetches the free Bitcoin-network sample", async () => {
    const sample = await fetchSample();
    assert.equal(sample.data.chain, "btc");
    assert.ok(sample.data.transactions.value > 0);
    assert.ok(sample.data.activeAddresses.value > 0);
  });

  it("parses the live brief 402 and accepts only the pinned Base rail", async () => {
    const inspect = await inspectBrief();
    assert.equal(inspect.status, 402);
    assert.equal(inspect.paymentRequired.resource.url, BRIEF_URL);
    assert.equal(inspect.selected.network, BASE_NETWORK);
    assert.equal(inspect.selected.amount, "10000");
    assert.equal(inspect.selected.payTo.toLowerCase(), SELLER_PAY_TO.toLowerCase());
    assert.equal(inspect.selected.asset.toLowerCase(), BASE_USDC.toLowerCase());
  });

  it("builds and signs an EIP-3009 payload against the live 402 and does not send it", async () => {
    const privateKey = generatePrivateKey();
    const account = privateKeyToAccount(privateKey);
    const inspect = await inspectBrief();
    const payment = await buildBriefPayment({
      privateKey,
      inspect,
      config: configFromEnv({ MAX_USDC_PER_CALL: "0.01", DAILY_BUDGET_USD: "0.10" }),
    });
    assert.equal(payment.from, account.address);
    assert.equal(payment.amountAtomic, 10_000n);
    assert.ok(payment.headers["PAYMENT-SIGNATURE"]);
    assert.equal(payment.payload.accepted.payTo.toLowerCase(), SELLER_PAY_TO.toLowerCase());
    assert.ok(isEIP3009Payload(payment.payload.payload as never));
    const auth = (payment.payload.payload as { authorization: { to: string; value: string; from: string } })
      .authorization;
    assert.equal(auth.to.toLowerCase(), SELLER_PAY_TO.toLowerCase());
    assert.equal(auth.value, "10000");
    assert.equal(auth.from.toLowerCase(), account.address.toLowerCase());
    assert.equal(formatUsdc(payment.amountAtomic), "$0.01");
  });

  it("dry-run buyBrief never retries with PAYMENT-SIGNATURE", async () => {
    const privateKey = generatePrivateKey();
    let paymentHeaderSent = false;
    let calls = 0;
    const fetcher: typeof fetch = async (input, init) => {
      calls += 1;
      const headers = new Headers(init?.headers);
      if (headers.get("PAYMENT-SIGNATURE") || headers.get("payment-signature") || headers.get("X-PAYMENT")) {
        paymentHeaderSent = true;
      }
      return fetch(input, { ...init, redirect: "manual" });
    };
    const result = await buyBrief({
      pay: false,
      privateKey,
      fetcher,
      config: configFromEnv({ AGENT_PRIVATE_KEY: privateKey, PAY: "0" }),
    });
    assert.equal(result.paid, false);
    assert.equal(paymentHeaderSent, false);
    assert.ok(calls >= 1);
    if (!result.paid) {
      assert.ok(result.payment.headers["PAYMENT-SIGNATURE"]);
    }
  });
});
