# Contest notes (verified 2026-11-29)

Local research notes for this entry. Nothing here was submitted; the submission email is drafted in `submission-draft.md` and has not been sent.

## Official pages

| What | URL |
| --- | --- |
| Build contest rules | https://www.blockchainiq.co/happy-holidays |
| Agent / x402 API docs | https://www.blockchainiq.co/agents |
| Free catalogue | https://www.blockchainiq.co/api/x402/v1 |
| Agent index | https://www.blockchainiq.co/agent-index.json |
| How x402 works | https://www.blockchainiq.co/agents/how-x402-works |
| Spending safeguards | https://www.blockchainiq.co/agents/spending-safeguards |
| Terms | https://www.blockchainiq.co/terms |
| Previous bounty announcement | https://www.blockchainiq.co/blog/x402-build-bounties |
| Previous bounty results (paid) | https://www.blockchainiq.co/blog/x402-integrations-from-the-build-bounty |
| Integrations page | https://www.blockchainiq.co/integrations |

## Build contest rules (verbatim summary from the rules page)

1. Name: Blockchain IQ Happy Holidays Build Contest.
2. Opens 11/26/2026. Entries close **12/25/2026 at 11:59 PM Central**. Winners are announced and paid by 12/31/2026.
3. Prize: **$100 in USDC per winner, three winners, one per slot**, paid on Base or Solana to the wallet the entrant names.
4. Slots: Solana Agent Kit; **Vercel AI SDK**; Bankr skills package (minimum of 3 skills).
5. An entry is a **public repository with a license, a README, and an integration that makes at least one paid call** to the Blockchain IQ x402 API (catalogue: https://www.blockchainiq.co/api/x402/v1).
6. Submit by email to **partnerships@blockchainiq.co** with the repository link, the slot, the transaction hash of one paid call, and the payout wallet.
7. Every entry is tested the same way: they clone it into a clean folder, follow the README, and make a paid call. An entry that does not complete a paid call does not pass.
8. Passing entries are judged on **technical soundness (60 points)**: correct payment handling, error handling, no secrets in the repository, tests; and **creativity (40 points)**: what the integration does with the data.
9. One prize per person or team. An entrant may submit to more than one slot.
10. Every passing entry is credited with a link on their integrations page, whether or not it wins.
11. They may leave a slot unpaid if no entry passes. Their decision is final. The repository stays public for at least 90 days after payment.
12. Entrants keep ownership of their code. Entering gives them permission to link to it and describe it.

Sponsor (from the same page, weekly giveaway section): **GJL Digital Investments, LLC (Blockchain IQ)**. Questions: partnerships@blockchainiq.co.

As of the fetch on 2026-11-29, the page showed **14 build contest entries** already submitted.

## Slot chosen

**Vercel AI SDK.**

Why this slot, not the others:

- The judges clone the repo, follow the README, and must complete a paid call in a clean folder. A Vercel AI SDK library plus `examples/buy-brief.ts` runs under Node with no Bankr account, no Solana Agent Kit install, and no LLM key.
- Bankr skills are primarily `SKILL.md` instruction packs installed into a Bankr agent (minimum three skills). That is a weaker fit for a clean-room paid-call check.
- Solana Agent Kit would require a Solana payment rail and wallet. We already pin and test the Base USDC rail that Blockchain IQ documents as the default.
- Creativity is scored at 40 points. The Market Pulse briefing (free Bitcoin-network sample + $0.01 brief → risk level, coin tones, 48-hour events, one-paragraph summary) is more than a thin paid-fetch wrapper, without a second paid call.

Planned qualifying call: `GET /api/x402/v1/brief` at **$0.01** USDC on Base. Total planned spend under $0.10.

## Scam / legitimacy check

- Named sponsor (GJL Digital Investments, LLC), named public rules, public submission address, no entry fee, no deposit, no paid registration.
- Previous framework bounty ($525 USDC total) is documented at the results post: 22 claims, 20 passed, four slot winners paid **in USDC on Base by Jeremy Green from his own Coinbase account, on 27 October 2026**. An 11/28/2026 update on the bounty page confirms all four slots were awarded and paid, and points builders to this contest.
- The only money we are asked to spend is the ~$0.01 x402 call to their own API, which is also how they verify the entry.
- Verdict: not treated as a scam. Still a contest: they may leave a slot unpaid if no entry passes, and their decision is final.

## Live 402 snapshot (unpaid, 2026-11-29)

`GET https://www.blockchainiq.co/api/x402/v1/brief` returned HTTP 402. Decoded `PAYMENT-REQUIRED` (x402 v2) accepted three rails, all amount `10000` ($0.01):

- Base `eip155:8453`, USDC `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`, payTo `0x617dA9383fbA67e86137BC4924b8b7E400fB7C9e`
- Solana `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`, USDC `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`, payTo `473o2o4QaubXvvAFr9jikTCEirA6xhpzMSBxJpbTocLf`
- Polygon `eip155:137`, USDC `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`, payTo `0x617dA9383fbA67e86137BC4924b8b7E400fB7C9e`

This client pays only the Base rail.

The catalogue also advertised a temporary free promo on `/stablecoins` until 2026-11-30T00:00 America/Chicago ("sign the payment as usual and retry; nothing is charged"). That promo is **not** used as the qualifying call. The contest requires a paid call; we use brief at $0.01.
