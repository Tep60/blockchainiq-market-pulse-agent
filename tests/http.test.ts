import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RedirectRefusedError } from "../src/errors.js";
import { fetchNoRedirect } from "../src/http.js";

describe("fetchNoRedirect", () => {
  it("refuses a 302 and does not follow Location", async () => {
    const original = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(null, {
        status: 302,
        headers: { location: "https://evil.example/steal" },
      });
    }) as typeof fetch;
    try {
      await assert.rejects(
        fetchNoRedirect("https://www.blockchainiq.co/api/x402/v1/brief"),
        RedirectRefusedError,
      );
      assert.equal(calls, 1);
    } finally {
      globalThis.fetch = original;
    }
  });
});
