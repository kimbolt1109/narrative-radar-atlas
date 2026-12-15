# 002. Tail breadth and on-chain confirmation

Date: 2026-12-04
Status: accepted

## Context

Most "Solana narrative" dashboards rank sectors by market cap change or raw volume, which
cannot separate two very different situations: a whole tail of small tokens rotating
together (a real narrative), and one large cap dragging an index while the tail stays flat.
A second failure mode is a CoinGecko volume spike that never shows up as Solana on-chain
activity — the move is exchange/listing driven, not usage driven.

## Decision

1. **Tail Breadth Index (TBI)** is the share of sub-$100M market cap tail tokens advancing
   in the sector, damped by the sector's top-2 large caps:
   `TBI = clamp01(tailBreadthRatio × (1 − 0.5 × largeCapAdvanceRatio))`.
   One large cap advancing with a flat tail therefore scores 0, and broad tail rotation
   without large-cap leadership scores near 1. Leaders are the top-2 tokens by market cap,
   and tail tokens are those below `TAIL_MARKET_CAP_CEILING_USD` that are not leaders.
2. **Turnover Velocity Z-Score** is the sector's `volume24h / marketCap` expressed in
   population standard deviations from the cross-sector baseline. A baseline with zero
   dispersion yields 0 instead of an infinite z-score.
3. **On-Chain Confirmation** crosses the CoinGecko volume spike ratio (24h volume vs the
   trailing baseline) with the Solana `getSignaturesForAddress` count ratio:
   `ONCHAIN_CONFIRMED` when both accelerate, `CEX_ONLY_DIVERGENCE` when volume spikes while
   transaction counts stay flat, `MIXED` in between. A sector with no on-chain evidence is
   always `MIXED`: absent evidence is not divergence. No evidence means no samples at all, or
   samples whose current and baseline signature counts are all zero (for example mainnet mints
   read on a devnet RPC); zero against zero is silence, not a flat delta. The API reports
   `onChainConfirmationAvailable: false` when no sector has any signature.
4. **Composite Narrative Momentum Score** is `0-100`: 40% breadth, 35% velocity (z mapped
   from −3..3 to 0..1), 25% confirmation (`1`, `0.6`, `0.25`).

## Consequences

The ranking answers "is the tail actually rotating, and is the move on-chain?" instead of
"which sector went up most". The cost is that the score is only as good as its inputs:
CoinGecko v3 serves no trailing volume history, so the live adapter derives the baseline
from a rolling in-memory median of its own refreshes and reports a spike ratio of 1 until
history exists; and on-chain sampling needs an operator-maintained CoinGecko coin id to SPL
mint map, without which every sector degrades to `MIXED`.
