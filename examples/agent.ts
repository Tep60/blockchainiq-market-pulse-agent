/**
 * How to wire the tools into the Vercel AI SDK.
 *
 * This file is documentation-as-code. The contest check does not need an LLM
 * key: run examples/buy-brief.ts --pay instead. If you do have a model provider
 * configured, you can uncomment generateText below.
 */
import { createBlockchainIqTools } from "../src/tools.js";

export const tools = createBlockchainIqTools();

export const toolNames = Object.keys(tools);

console.log("Vercel AI SDK tools ready:", toolNames.join(", "));
console.log("Pass them as `tools` to generateText / streamText.");
console.log("Paid tools stay dry-run unless PAY=1 or createBlockchainIqTools({ pay: true }) is used.");

// Example (not run):
// import { generateText } from "ai";
// const result = await generateText({
//   model: yourModel,
//   tools: createBlockchainIqTools({ pay: true }),
//   prompt: "Give me a Blockchain IQ market pulse. Buy the one-cent brief if needed.",
// });
