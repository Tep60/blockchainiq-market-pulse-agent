# Blockchain IQ tools for the Vercel AI SDK

Vercel AI SDK tools that buy [Blockchain IQ](https://www.blockchainiq.co/agents) market data over the [x402](https://www.blockchainiq.co/agents/how-x402-works) protocol, plus a **Market Pulse** briefing that turns the one-cent brief and the free Bitcoin-network sample into a short summary an agent can read.

This repository is an entry in the [Blockchain IQ Happy Holidays Build Contest](https://www.blockchainiq.co/happy-holidays) (Vercel AI SDK slot). It is MIT-licensed, original, and has no affiliation with Blockchain IQ beyond using their public API.

The data is market data and analysis, not investment advice. [Terms](https://www.blockchainiq.co/terms).

## What you get

Four tools you can pass to `generateText` / `streamText`:

| Tool | Cost | What it does |
| --- | --- | --- |
| `blockchainiqCatalog` | Free | Lists catalogue resources, prices and payment rails |
| `blockchainiqSample` | Free | Bitcoin network activity (transactions, active addresses, fees) |
| `blockchainiqBrief` | $0.01 USDC on Base | Prices and recent moves for BTC, ETH, SOL and XRP, 48-hour events, risk flags |
| `blockchainiqMarketPulse` | $0.01 USDC on Base | Buys the brief, adds the free sample, and composes a structured pulse (risk level, coin tones, 48-hour events, one-paragraph summary) |

Payment is **off by default**. A paid call happens only when you pass `--pay` or set `PAY=1`, and only after the 402 challenge matches the pinned seller terms.

## Requirements

- Node.js 20 or later (24 is fine)
- For a paid call: a dedicated Base wallet funded with a little USDC (about $0.05 covers several $0.01 brief calls). No ETH is required: EIP-3009 transfer-with-authorization is gasless for the payer; the facilitator pays gas.

## Quick start (what the contest check should run)

```bash
npm install
cp .env.example .env
# For a paid call only, put a dedicated Base private key in .env:
#   AGENT_PRIVATE_KEY=0x...
npm test
npm run inspect
```

`npm run inspect` (or `node dist/examples/buy-brief.js` after `npm run build`) hits the live brief resource, expects HTTP 402, checks the challenge against the pinned seller / USDC / Base / $0.01 terms, and — if `AGENT_PRIVATE_KEY` is set — builds and signs a payment payload. It does **not** send the payment.

To make the qualifying paid call ($0.01 USDC on Base):

```bash
# key from the environment, never from the repository
export AGENT_PRIVATE_KEY=0x...
npm run inspect -- --pay
```

The script prints the settlement transaction hash from the `PAYMENT-RESPONSE` header on success. That hash is what the contest submission email needs.

A Market Pulse run is the same flag:

```bash
npm run pulse            # free sample + dry-run 402
npm run pulse -- --pay   # $0.01, then prints the briefing
```

If `npm install` is run with install scripts off, this path still works: tests and examples compile with `tsc` (pure JavaScript) and run under Node. They do not need `tsx` or `esbuild`.

## Use in a Vercel AI SDK agent

```ts
import { generateText } from "ai";
import { createBlockchainIqTools } from "blockchainiq-ai-sdk";

const tools = createBlockchainIqTools({ pay: true }); // spends $0.01 when the model calls brief or pulse

const result = await generateText({
  model: yourModel,
  tools,
  prompt: "Give me a Blockchain IQ market pulse. Buy the one-cent brief if you need it.",
});
```

Leave `pay` false (the default) while you develop. See `examples/agent.ts`.

The contest check does **not** need an LLM API key. `examples/buy-brief.ts --pay` is enough.

## Payment safeguards

Before anything is signed, the client checks the 402 challenge against terms pinned in `src/constants.ts` (and cross-checked against the free catalogue):

- Resource URL is `https://www.blockchainiq.co/api/x402/v1/brief`
- Scheme `exact`, network `eip155:8453` (Base)
- Asset is USDC on Base (`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`)
- Recipient is Blockchain IQ's advertised payTo (`0x617dA9383fbA67e86137BC4924b8b7E400fB7C9e`)
- Amount is exactly $0.01 (10000 atomic units) and not above `MAX_USDC_PER_CALL` (default $0.01)
- At most one payment per task, and a process-daily budget (`DAILY_BUDGET_USD`, default $0.10)
- HTTP redirects are refused
- The private key is read only from `AGENT_PRIVATE_KEY`; it is never logged or written to the repository

A 404 or an error response is not paid. Prices can change: if the catalogue or the 402 disagrees with the pinned $0.01 brief price, the client refuses rather than overpaying.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `AGENT_PRIVATE_KEY` | unset | Dedicated Base wallet, 0x-prefixed 32-byte hex |
| `MAX_USDC_PER_CALL` | `0.01` | Per-payment cap, in USD |
| `DAILY_BUDGET_USD` | `0.10` | Process-daily cap, counted when a payment is signed |
| `PAY` | `0` | Set to `1` to allow settlement; `--pay` on the CLI does the same |

## Tests

`npm test` compiles the TypeScript and runs `node:test`. The suite covers:

- Payment-guard accept and reject cases on a saved live 402 fixture
- Header decode round-trip
- Market Pulse composition
- Config validation (including rejection of a short key, without printing it)
- Redirect refusal
- Live unpaid calls: catalogue, free sample, brief 402 parse, EIP-3009 payload construction against the live challenge, and a dry-run that asserts `PAYMENT-SIGNATURE` is not sent

No test sends a payment.

## Repository layout

```
src/           library (guards, client, tools, pulse)
examples/      buy-brief, market-pulse, agent wiring
tests/         unit tests + live unpaid tests, with fixtures
CONTEST.md     verified contest rules and links

```

## License

MIT. See [LICENSE](./LICENSE). Blockchain IQ's data remains subject to their terms.
