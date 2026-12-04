import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { PaymentRequired } from "@x402/core/types";

const here = dirname(fileURLToPath(import.meta.url));

export function loadFixture<T>(name: string): T {
  const candidates = [
    join(here, "fixtures", name),
    join(here, "..", "..", "tests", "fixtures", name),
    join(here, "..", "fixtures", name),
  ];
  for (const path of candidates) {
    try {
      return JSON.parse(readFileSync(path, "utf8")) as T;
    } catch {
      continue;
    }
  }
  throw new Error(`fixture not found: ${name} (looked in ${candidates.join(", ")})`);
}

export function cloneFixture<T>(name: string): T {
  return structuredClone(loadFixture<T>(name));
}

export function briefChallenge(): PaymentRequired {
  return cloneFixture<PaymentRequired>("brief-402.json");
}
