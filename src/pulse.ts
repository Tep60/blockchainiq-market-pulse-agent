import { DISCLAIMER, TERMS_URL } from "./constants.js";
import type { BriefEvent, BriefResponse, SampleResponse } from "./client.js";

export type CoinTone = "up" | "down" | "flat";
export type RiskLevel = "low" | "elevated" | "high";

export type PulseCoin = {
  symbol: string;
  price: number;
  change24h?: number;
  change7d?: number;
  change30d?: number;
  rank?: number;
  tone: CoinTone;
};

export type PulseBitcoinNetwork = {
  asOf: string;
  transactions: number;
  activeAddresses: number;
  feesBtc: number;
};

export type MarketPulse = {
  title: string;
  asOf: string;
  disclaimer: string;
  terms: string;
  coins: PulseCoin[];
  events48h: BriefEvent[];
  riskFlags: string[];
  riskLevel: RiskLevel;
  bitcoinNetwork?: PulseBitcoinNetwork;
  summary: string;
};

function toneOf(change24h?: number): CoinTone {
  if (change24h === undefined || Number.isNaN(change24h) || Math.abs(change24h) < 0.25) return "flat";
  return change24h > 0 ? "up" : "down";
}

function riskLevel(flags: string[], events: BriefEvent[]): RiskLevel {
  const text = flags.join(" ").toLowerCase();
  const highEvent = events.some((e) => (e.importance ?? 0) >= 3);
  if (/\bhigh[- ]importance\b/.test(text) || (highEvent && flags.length > 0)) return "high";
  if (flags.length > 0 || highEvent) return "elevated";
  return "low";
}

function fmtPct(n?: number): string {
  if (n === undefined || Number.isNaN(n)) return "n/a";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(2)}%`;
}

function fmtPrice(n: number): string {
  if (!Number.isFinite(n)) return "n/a";
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return n.toLocaleString("en-US", { maximumFractionDigits: 6 });
}

/**
 * Turn a paid market brief (and, when present, the free Bitcoin-network sample)
 * into a short briefing an agent can read without re-parsing the raw JSON.
 * This is analysis of the seller's figures, not investment advice.
 */
export function composeMarketPulse(brief: BriefResponse, sample?: SampleResponse): MarketPulse {
  const data = brief.data;
  if (!data || !Array.isArray(data.coins)) {
    throw new Error("Brief is missing data.coins");
  }
  const coins: PulseCoin[] = data.coins.map((c) => ({
    symbol: (c.symbol ?? c.coinId ?? "?").toUpperCase(),
    price: c.price,
    change24h: c.change24h,
    change7d: c.change7d,
    change30d: c.change30d,
    rank: c.marketCapRank,
    tone: toneOf(c.change24h),
  }));
  const events48h = Array.isArray(data.events) ? data.events : [];
  const riskFlags = Array.isArray(data.flags) ? data.flags : [];
  const level = riskLevel(riskFlags, events48h);

  let bitcoinNetwork: PulseBitcoinNetwork | undefined;
  if (sample?.data) {
    bitcoinNetwork = {
      asOf: sample.data.asOf,
      transactions: sample.data.transactions.value,
      activeAddresses: sample.data.activeAddresses.value,
      feesBtc: sample.data.fees.value,
    };
  }

  const movers = coins
    .map((c) => `${c.symbol} ${fmtPrice(c.price)} (24h ${fmtPct(c.change24h)})`)
    .join("; ");
  const eventBit =
    events48h.length === 0
      ? "No dated events were listed for the next 48 hours."
      : `Next 48h: ${events48h
          .map((e) => `${e.title} (${e.date}${e.time ? " " + e.time : ""}${e.importance ? `, importance ${e.importance}` : ""})`)
          .join("; ")}.`;
  const networkBit = bitcoinNetwork
    ? ` Bitcoin network (${bitcoinNetwork.asOf}): ${bitcoinNetwork.transactions.toLocaleString("en-US")} transactions, ${bitcoinNetwork.activeAddresses.toLocaleString("en-US")} active addresses, ${bitcoinNetwork.feesBtc} BTC in fees.`
    : "";
  const summary = `Market pulse as of ${data.asOf}: ${movers}. Risk level ${level}. ${eventBit}${networkBit} ${DISCLAIMER}`;

  return {
    title: "Blockchain IQ market pulse",
    asOf: data.asOf,
    disclaimer: brief.disclaimer ?? DISCLAIMER,
    terms: brief.terms ?? TERMS_URL,
    coins,
    events48h,
    riskFlags,
    riskLevel: level,
    bitcoinNetwork,
    summary,
  };
}
