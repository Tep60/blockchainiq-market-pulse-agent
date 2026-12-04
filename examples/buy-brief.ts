/**
 * Clean-room entry point for the Happy Holidays contest check.
 *
 *   npx tsx examples/buy-brief.ts              # or: npm run inspect
 *   AGENT_PRIVATE_KEY=0x... npx tsx examples/buy-brief.ts --pay
 *
 * Default is a dry-run: the live 402 is fetched, validated against pinned
 * seller terms, and a payment payload is built (if a key is set). The
 * PAYMENT-SIGNATURE is never sent unless you pass --pay (or PAY=1).
 *
 * --pay spends $0.01 USDC on Base. Use a dedicated wallet with a small balance.
 */
import { buyBrief, confirmCataloguePins, fetchCatalog } from "../src/client.js";
import { configFromEnv } from "../src/config.js";
import { formatUsdc } from "../src/money.js";

function wantsPay(argv: string[]): boolean {
  return argv.includes("--pay") || argv.includes("-p");
}

function printPayloadSummary(label: string, value: unknown) {
  const text = JSON.stringify(value, null, 2);
  // Never dump a private key if a caller accidentally stuffed one into an object.
  const redacted = text.replace(/"(privateKey|private_key|AGENT_PRIVATE_KEY)"\s*:\s*"[^"]+"/gi, '"$1": "<redacted>"');
  console.log(label);
  console.log(redacted);
}

async function main() {
  const pay = wantsPay(process.argv.slice(2));
  const config = configFromEnv();
  console.log("Blockchain IQ brief —", pay ? "PAID MODE ($0.01 USDC on Base)" : "dry-run (no payment sent)");
  console.log("per-call cap", formatUsdc(config.maxAmountAtomic), "| daily budget", formatUsdc(config.dailyBudgetAtomic));
  console.log("wallet configured:", config.privateKey ? "yes (key taken from AGENT_PRIVATE_KEY)" : "no");

  const catalog = await fetchCatalog();
  await confirmCataloguePins(catalog);
  const briefMeta = catalog.data.find((r) => r.id === "brief");
  console.log("catalogue ok; brief listed at", briefMeta?.path, "for", briefMeta?.price);

  const result = await buyBrief({ pay, config });
  const selected = result.inspect.selected;
  console.log("unpaid GET /brief ->", result.inspect.status);
  console.log(
    "accepted:",
    selected.scheme,
    selected.network,
    "amount",
    selected.amount,
    `(${formatUsdc(BigInt(selected.amount))})`,
    "asset",
    selected.asset,
    "payTo",
    selected.payTo,
  );

  if (!result.paid) {
    console.log(
      "payment payload:",
      result.payment.headers["PAYMENT-SIGNATURE"]
        ? `signed by ${result.payment.from}, header length ${result.payment.headers["PAYMENT-SIGNATURE"].length} (NOT sent)`
        : "not signed (set AGENT_PRIVATE_KEY to also build the EIP-3009 authorization)",
    );
    if (result.payment.payload.payload && typeof result.payment.payload.payload === "object") {
      printPayloadSummary("payload contents:", result.payment.payload.payload);
    }
    console.log("Dry-run complete. Re-run with --pay to settle $0.01 USDC and print the transaction hash.");
    return;
  }

  console.log("paid GET /brief -> 200");
  console.log("settlement hash:", result.transactionHash ?? "(missing PAYMENT-RESPONSE transaction)");
  if (result.settlement) {
    console.log("payer:", result.settlement.payer, "| network:", result.settlement.network, "| success:", result.settlement.success);
  }
  printPayloadSummary("brief:", result.brief);
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("buy-brief failed:", message);
  process.exitCode = 1;
});
