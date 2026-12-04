import {
  decodePaymentRequiredHeader,
  decodePaymentResponseHeader,
  encodePaymentSignatureHeader,
} from "@x402/core/http";
import type { PaymentPayload, PaymentRequired, PaymentRequirements, SettleResponse } from "@x402/core/types";
import { PaymentGuardError } from "./errors.js";

export type { PaymentPayload, PaymentRequired, PaymentRequirements, SettleResponse };

function getHeader(headers: Headers, name: string): string | null {
  const direct = headers.get(name);
  if (direct) return direct;
  // Some stacks expose the v1 alias.
  if (name.toLowerCase() === "payment-required") return headers.get("X-PAYMENT-REQUIRED");
  if (name.toLowerCase() === "payment-response") {
    return headers.get("X-PAYMENT-RESPONSE") ?? headers.get("x-payment-response");
  }
  return null;
}

/** Decode a PAYMENT-REQUIRED header (or a full 402 Response) into a PaymentRequired object. */
export function decodePaymentRequired(source: Headers | Response | string): PaymentRequired {
  const raw =
    typeof source === "string"
      ? source
      : getHeader(source instanceof Response ? source.headers : source, "PAYMENT-REQUIRED");
  if (!raw) {
    throw new PaymentGuardError("PAYMENT-REQUIRED header is missing");
  }
  try {
    return decodePaymentRequiredHeader(raw);
  } catch (err) {
    throw new PaymentGuardError(
      `Could not decode PAYMENT-REQUIRED header: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

/** Decode PAYMENT-RESPONSE after a settled call. Returns undefined if the header is absent. */
export function decodePaymentResponse(source: Headers | Response): SettleResponse | undefined {
  const headers = source instanceof Response ? source.headers : source;
  const raw = getHeader(headers, "PAYMENT-RESPONSE");
  if (!raw) return undefined;
  try {
    return decodePaymentResponseHeader(raw);
  } catch (err) {
    throw new PaymentGuardError(
      `Could not decode PAYMENT-RESPONSE header: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

export function encodePaymentSignature(payload: PaymentPayload): Record<string, string> {
  const value = encodePaymentSignatureHeader(payload);
  return { "PAYMENT-SIGNATURE": value };
}
