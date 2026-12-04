import { x402Client } from "@x402/core/client";
import { wrapFetchWithPayment } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import type { PaymentPayload, PaymentRequired, PaymentRequirements, SettleResponse } from "@x402/core/types";
import { privateKeyToAccount } from "viem/accounts";
import { decodePaymentRequired, decodePaymentResponse, encodePaymentSignature } from "./challenge.js";
import {
  type ClientConfig,
  configFromEnv,
  requirePrivateKey,
} from "./config.js";
import {
  BRIEF_PINS,
  type GuardPins,
  type SpendLedger,
  assertSafeToPay,
  assertWithinBudget,
  emptyLedger,
  recordSigned,
  selectPinnedOption,
} from "./guard.js";
import { BRIEF_URL, CATALOG_URL, SAMPLE_URL } from "./constants.js";
import { ConfigError, PaymentGuardError, UnexpectedStatusError } from "./errors.js";
import { fetchNoRedirect } from "./http.js";
import { formatUsdc } from "./money.js";

export type CatalogResource = {
  id: string;
  method?: string;
  path: string;
  price: string;
  priceClass?: string;
  title?: string;
  description?: string;
};

export type Catalog = {
  source?: string;
  x402Version?: number;
  network?: string;
  asset?: string;
  paymentRails?: Array<{ network: string; networkName?: string; asset?: string; payTo: string }>;
  data: CatalogResource[];
};

export type SampleResponse = {
  source?: string;
  disclaimer?: string;
  terms?: string;
  note?: string;
  credit?: string;
  data: {
    chain: string;
    dashboardSlug?: string;
    title?: string;
    asOf: string;
    transactions: { value: number; unit: string; basis?: string };
    activeAddresses: { value: number; unit: string; basis?: string };
    fees: { value: number; unit: string; basis?: string };
    refreshedAt?: string;
  };
};

export type BriefCoin = {
  coinId?: string;
  symbol: string;
  price: number;
  change24h?: number;
  change7d?: number;
  change30d?: number;
  marketCapRank?: number;
  priceSource?: string;
};

export type BriefEvent = {
  date: string;
  time?: string | null;
  title: string;
  category?: string;
  importance?: number;
};

export type BriefData = {
  asOf: string;
  coins: BriefCoin[];
  events: BriefEvent[];
  flags: string[];
};

export type BriefResponse = {
  source?: string;
  disclaimer?: string;
  terms?: string;
  flagCount?: number;
  eventCount?: number;
  data: BriefData;
};

export type InspectResult = {
  status: number;
  url: string;
  paymentRequired: PaymentRequired;
  selected: PaymentRequirements;
  body: unknown;
};

export type BuiltPayment = {
  payload: PaymentPayload;
  headers: Record<string, string>;
  selected: PaymentRequirements;
  from: string;
  amountAtomic: bigint;
};

export type DryRunResult = {
  paid: false;
  inspect: InspectResult;
  payment: BuiltPayment;
};

export type PaidResult = {
  paid: true;
  inspect: InspectResult;
  brief: BriefResponse;
  settlement?: SettleResponse;
  transactionHash?: string;
};

async function readJson(response: Response, url: string): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    throw new UnexpectedStatusError(response.status, url, `non-JSON body: ${text.slice(0, 200)}`);
  }
}

export async function fetchCatalog(fetcher: typeof fetch = fetchNoRedirect): Promise<Catalog> {
  const response = await fetcher(CATALOG_URL, { headers: { accept: "application/json" } });
  if (response.status !== 200) {
    throw new UnexpectedStatusError(response.status, CATALOG_URL, "expected 200 from the free catalogue");
  }
  const body = (await readJson(response, CATALOG_URL)) as Catalog;
  if (!body || !Array.isArray(body.data)) {
    throw new PaymentGuardError("Catalogue response is missing a data array");
  }
  return body;
}

export async function fetchSample(fetcher: typeof fetch = fetchNoRedirect): Promise<SampleResponse> {
  const response = await fetcher(SAMPLE_URL, { headers: { accept: "application/json" } });
  if (response.status !== 200) {
    throw new UnexpectedStatusError(response.status, SAMPLE_URL, "expected 200 from the free sample");
  }
  const body = (await readJson(response, SAMPLE_URL)) as SampleResponse;
  if (!body?.data?.asOf || body.data.transactions === undefined) {
    throw new PaymentGuardError("Sample response is missing Bitcoin network fields");
  }
  return body;
}

export async function inspectBrief(
  fetcher: typeof fetch = fetchNoRedirect,
  pins: GuardPins = BRIEF_PINS,
): Promise<InspectResult> {
  const response = await fetcher(BRIEF_URL, { headers: { accept: "application/json" } });
  if (response.status !== 402) {
    throw new UnexpectedStatusError(response.status, BRIEF_URL, "expected HTTP 402 from an unpaid brief call");
  }
  const paymentRequired = decodePaymentRequired(response);
  const selected = assertSafeToPay(paymentRequired, pins);
  const body = await readJson(response, BRIEF_URL);
  return { status: response.status, url: BRIEF_URL, paymentRequired, selected, body };
}

function buildClient(privateKey: `0x${string}`, config: ClientConfig, pins: GuardPins, ledger: { current: SpendLedger }) {
  const account = privateKeyToAccount(privateKey);
  const client = x402Client.fromConfig({
    schemes: [{ network: pins.network, client: new ExactEvmScheme(account) }],
    spendControls: { maxAmountPerPayment: Number(pins.maxAmount) / 1e6 },
    paymentRequirementsSelector: (_version, reqs) => selectPinnedOption(reqs, pins),
  });
  client.onBeforePaymentCreation(async ({ paymentRequired, selectedRequirements }) => {
    try {
      assertSafeToPay(paymentRequired, pins, selectedRequirements);
      assertWithinBudget(ledger.current, BigInt(selectedRequirements.amount), config.dailyBudgetAtomic);
    } catch (err) {
      return {
        abort: true as const,
        reason: err instanceof Error ? err.message : String(err),
      };
    }
  });
  client.onAfterPaymentCreation(async ({ selectedRequirements }) => {
    ledger.current = recordSigned(ledger.current, BigInt(selectedRequirements.amount));
  });
  return { client, account };
}

export async function buildBriefPayment(
  options: {
    privateKey: `0x${string}`;
    inspect?: InspectResult;
    config?: ClientConfig;
    pins?: GuardPins;
    ledger?: { current: SpendLedger };
  },
): Promise<BuiltPayment> {
  const pins = options.pins ?? BRIEF_PINS;
  const config = options.config ?? configFromEnv();
  const inspect = options.inspect ?? (await inspectBrief(fetchNoRedirect, pins));
  const ledger = options.ledger ?? { current: emptyLedger() };
  const { client, account } = buildClient(options.privateKey, config, pins, ledger);
  let payload: PaymentPayload;
  try {
    payload = await client.createPaymentPayload(inspect.paymentRequired);
  } catch (err) {
    throw new PaymentGuardError(
      `Refused to build payment: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  const headers = encodePaymentSignature(payload);
  return {
    payload,
    headers,
    selected: inspect.selected,
    from: account.address,
    amountAtomic: BigInt(inspect.selected.amount),
  };
}

/**
 * Dry-run (default) or paid call to GET /brief.
 *
 * Dry-run: hits the live 402, validates it, signs an EIP-3009 authorization, and
 * does not send PAYMENT-SIGNATURE. Paid: retries once with the official @x402/fetch
 * wrapper, still under the same guards (pinned rail, cap, one payment, no redirects).
 */
export async function buyBrief(
  options: {
    pay?: boolean;
    privateKey?: `0x${string}`;
    config?: ClientConfig;
    fetcher?: typeof fetch;
    pins?: GuardPins;
  } = {},
): Promise<DryRunResult | PaidResult> {
  const config = options.config ?? configFromEnv();
  const pay = options.pay ?? config.pay;
  const pins = options.pins ?? {
    ...BRIEF_PINS,
    maxAmount: config.maxAmountAtomic < BRIEF_PINS.maxAmount ? config.maxAmountAtomic : BRIEF_PINS.maxAmount,
  };
  // Keep expectedAmount unless the caller raised the cap for a different resource.
  if (pins.expectedAmount !== undefined && pins.maxAmount < pins.expectedAmount) {
    throw new ConfigError(
      `Per-call cap ${formatUsdc(pins.maxAmount)} is below the expected brief price ${formatUsdc(pins.expectedAmount)}`,
    );
  }
  const fetcher = options.fetcher ?? fetchNoRedirect;
  const inspect = await inspectBrief(fetcher, pins);

  if (!pay) {
    const key = options.privateKey ?? config.privateKey;
    if (!key) {
      // Still a useful dry-run: challenge parsed and guarded, no signature.
      return {
        paid: false,
        inspect,
        payment: {
          payload: {
            x402Version: inspect.paymentRequired.x402Version,
            resource: inspect.paymentRequired.resource,
            accepted: inspect.selected,
            payload: { signed: false, reason: "no AGENT_PRIVATE_KEY in dry-run" },
          },
          headers: {},
          selected: inspect.selected,
          from: "",
          amountAtomic: BigInt(inspect.selected.amount),
        },
      };
    }
    const payment = await buildBriefPayment({ privateKey: key, inspect, config, pins });
    return { paid: false, inspect, payment };
  }

  const key = options.privateKey ?? requirePrivateKey(config, "make a paid call");
  const ledger = { current: emptyLedger() };
  const { client } = buildClient(key, config, pins, ledger);
  const payFetch = wrapFetchWithPayment(fetcher, client);
  const response = await payFetch(BRIEF_URL, { headers: { accept: "application/json" } });
  if (response.status !== 200) {
    const required = response.status === 402 ? (() => {
      try {
        return decodePaymentRequired(response);
      } catch {
        return undefined;
      }
    })() : undefined;
    const reason = required?.error ?? (await response.text().catch(() => ""));
    throw new UnexpectedStatusError(
      response.status,
      BRIEF_URL,
      `paid retry failed${reason ? `: ${reason}` : ""}`,
    );
  }
  const settlement = decodePaymentResponse(response);
  const brief = (await readJson(response, BRIEF_URL)) as BriefResponse;
  if (!brief?.data?.coins) {
    throw new PaymentGuardError("Paid brief response is missing data.coins");
  }
  return {
    paid: true,
    inspect,
    brief,
    settlement,
    transactionHash: settlement?.transaction,
  };
}

export async function confirmCataloguePins(catalog?: Catalog): Promise<void> {
  const data = catalog ?? (await fetchCatalog());
  const brief = data.data.find((r) => r.id === "brief");
  if (!brief) throw new PaymentGuardError("Catalogue does not list the brief resource");
  if (brief.price !== "$0.01") {
    throw new PaymentGuardError(`Catalogue brief price is ${brief.price}, expected $0.01`);
  }
  const baseRail = (data.paymentRails ?? []).find((r) => r.network === BRIEF_PINS.network);
  if (baseRail && !baseRail.payTo) {
    throw new PaymentGuardError("Catalogue Base rail is missing payTo");
  }
  if (baseRail && baseRail.payTo.toLowerCase() !== BRIEF_PINS.payTo.toLowerCase()) {
    throw new PaymentGuardError(
      `Catalogue Base payTo ${baseRail.payTo} does not match the pinned seller ${BRIEF_PINS.payTo}`,
    );
  }
}
