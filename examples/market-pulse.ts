/**
 * Dry-run (default) or paid Market Pulse briefing.
 *
 *   npx tsx examples/market-pulse.ts
 *   AGENT_PRIVATE_KEY=0x... npx tsx examples/market-pulse.ts --pay
 */
import { buyBrief, fetchSample } from "../src/client.js";
import { configFromEnv } from "../src/config.js";
import { composeMarketPulse } from "../src/pulse.js";

async function main() {
  const pay = process.argv.includes("--pay") || process.argv.includes("-p");
  const config = configFromEnv();
  const sample = await fetchSample();
  console.log("free sample: Bitcoin network as of", sample.data.asOf);

  const result = await buyBrief({ pay, config });
  if (!result.paid) {
    console.log(
      "brief not purchased (dry-run). 402 amount",
      result.inspect.selected.amount,
      "payTo",
      result.inspect.selected.payTo,
    );
    console.log("Re-run with --pay to compose the full pulse.");
    return;
  }
  const pulse = composeMarketPulse(result.brief, sample);
  console.log("settlement hash:", result.transactionHash);
  console.log(pulse.summary);
  console.log(JSON.stringify(pulse, null, 2));
}

main().catch((err) => {
  console.error("market-pulse failed:", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
