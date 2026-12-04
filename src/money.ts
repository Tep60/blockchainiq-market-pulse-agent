import { USDC_DECIMALS } from "./constants.js";

export function usdToAtomic(usd: number): bigint {
  if (!Number.isFinite(usd) || usd < 0) {
    throw new RangeError(`invalid USD amount: ${usd}`);
  }
  return BigInt(Math.round(usd * 10 ** USDC_DECIMALS));
}

export function atomicToUsd(atomic: bigint): number {
  return Number(atomic) / 10 ** USDC_DECIMALS;
}

export function formatUsdc(atomic: bigint): string {
  return `$${atomicToUsd(atomic).toFixed(2)}`;
}

export function sameAddress(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function normalizeAddress(address: string): string {
  return address.trim().toLowerCase();
}

/** Compare resource URLs ignoring a trailing slash and default HTTPS port. */
export function sameResourceUrl(a: string, b: string): boolean {
  try {
    const left = new URL(a);
    const right = new URL(b);
    const path = (p: string) => (p.endsWith("/") && p.length > 1 ? p.slice(0, -1) : p);
    return (
      left.protocol === right.protocol &&
      left.hostname.toLowerCase() === right.hostname.toLowerCase() &&
      path(left.pathname) === path(right.pathname) &&
      left.search === right.search
    );
  } catch {
    return a.replace(/\/$/, "") === b.replace(/\/$/, "");
  }
}
