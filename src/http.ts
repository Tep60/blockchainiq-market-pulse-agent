import { RedirectRefusedError } from "./errors.js";

/**
 * fetch wrapper that never follows HTTP redirects. A 3xx on a paid (or about-to-be-paid)
 * request is treated as hostile and refused.
 */
export async function fetchNoRedirect(
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
): Promise<Response> {
  const url = String(input instanceof Request ? input.url : input);
  const response = await fetch(input, { ...init, redirect: "manual" });
  if (response.status >= 300 && response.status < 400) {
    throw new RedirectRefusedError(response.status, url, response.headers.get("location"));
  }
  return response;
}
