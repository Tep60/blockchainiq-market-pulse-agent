import { tool } from "ai";
import { z } from "zod";
import {
  buyBrief,
  confirmCataloguePins,
  fetchCatalog,
  fetchSample,
  type BriefResponse,
  type PaidResult,
} from "./client.js";
import { type ClientConfig, configFromEnv } from "./config.js";
import { formatUsdc } from "./money.js";
import { composeMarketPulse, type MarketPulse } from "./pulse.js";

export type ToolsetOptions = {
  config?: ClientConfig;
  /** When false, paid tools inspect and (if a key is present) sign, but never settle. Default follows config.pay. */
  pay?: boolean;
  privateKey?: `0x${string}`;
};

function resolve(options: ToolsetOptions) {
  const config = options.config ?? configFromEnv();
  return { config, pay: options.pay ?? config.pay, privateKey: options.privateKey ?? config.privateKey };
}

/**
 * Vercel AI SDK tools for Blockchain IQ.
 *
 * - blockchainiqCatalog / blockchainiqSample are free.
 * - blockchainiqBrief and blockchainiqMarketPulse buy the $0.01 brief on Base
 *   only when `pay` is true and AGENT_PRIVATE_KEY is set.
 */
export function createBlockchainIqTools(options: ToolsetOptions = {}) {
  const ctx = resolve(options);

  const blockchainiqCatalog = tool({
    description:
      "List Blockchain IQ x402 resources, prices and payment rails. Free, no payment. Start here to see what a paid call would cost.",
    inputSchema: z.object({}),
    execute: async () => {
      const catalog = await fetchCatalog();
      await confirmCataloguePins(catalog);
      return {
        x402Version: catalog.x402Version,
        network: catalog.network,
        asset: catalog.asset,
        paymentRails: catalog.paymentRails,
        resources: catalog.data.map((r) => ({
          id: r.id,
          method: r.method ?? "GET",
          path: r.path,
          price: r.price,
          title: r.title,
        })),
      };
    },
  });

  const blockchainiqSample = tool({
    description:
      "Fetch the free Bitcoin-network sample (transactions, active addresses, fees). Use this to test parsing before spending USDC.",
    inputSchema: z.object({}),
    execute: async () => fetchSample(),
  });

  const blockchainiqBrief = tool({
    description:
      "Buy the Blockchain IQ market brief over x402 ($0.01 USDC on Base): BTC, ETH, SOL and XRP prices and moves, 48-hour events, and risk flags. Refuses to pay if the 402 challenge does not match the pinned seller, token, network and price. When pay is disabled, returns the validated 402 challenge instead of spending.",
    inputSchema: z.object({}),
    execute: async () => {
      const result = await buyBrief({
        pay: ctx.pay,
        privateKey: ctx.privateKey,
        config: ctx.config,
      });
      if (result.paid) {
        return {
          mode: "paid" as const,
          transactionHash: result.transactionHash,
          settlement: result.settlement,
          brief: result.brief,
        };
      }
      return {
        mode: "dry-run" as const,
        amount: formatUsdc(result.payment.amountAtomic),
        payTo: result.inspect.selected.payTo,
        network: result.inspect.selected.network,
        signed: Boolean(result.payment.headers["PAYMENT-SIGNATURE"]),
        from: result.payment.from || null,
        note: "No payment was sent. Re-run with pay enabled and a funded Base wallet to buy the brief.",
      };
    },
  });

  const blockchainiqMarketPulse = tool({
    description:
      "Build a Market Pulse briefing: free Bitcoin-network sample plus the $0.01 market brief, composed into a short summary with risk level and 48-hour events. Pays only when pay is enabled. Not investment advice.",
    inputSchema: z.object({}),
    execute: async (): Promise<
      | { mode: "paid"; transactionHash?: string; pulse: MarketPulse }
      | {
          mode: "dry-run";
          amount: string;
          payTo: string;
          network: string;
          signed: boolean;
          sample: Awaited<ReturnType<typeof fetchSample>>;
          note: string;
        }
    > => {
      const sample = await fetchSample();
      const result = await buyBrief({
        pay: ctx.pay,
        privateKey: ctx.privateKey,
        config: ctx.config,
      });
      if (result.paid) {
        return {
          mode: "paid",
          transactionHash: result.transactionHash,
          pulse: composeMarketPulse(result.brief as BriefResponse, sample),
        };
      }
      return {
        mode: "dry-run",
        amount: formatUsdc(result.payment.amountAtomic),
        payTo: result.inspect.selected.payTo,
        network: result.inspect.selected.network,
        signed: Boolean(result.payment.headers["PAYMENT-SIGNATURE"]),
        sample,
        note: "Sample fetched. Brief was not purchased. Re-run with pay enabled to compose the full pulse.",
      };
    },
  });

  return {
    blockchainiqCatalog,
    blockchainiqSample,
    blockchainiqBrief,
    blockchainiqMarketPulse,
  };
}

export type BlockchainIqTools = ReturnType<typeof createBlockchainIqTools>;

/** Narrow a paid buyBrief result for callers that already checked result.paid. */
export function asPaid(result: { paid: boolean }): asserts result is PaidResult {
  if (!result.paid) throw new Error("expected a paid result");
}
