import type {
  NarrativeSector,
  OnChainActivitySample,
  TailTokenMetric,
} from "@narrative-radar/core";
import { describe, expect, it } from "vitest";

import {
  ONCHAIN_CONFIRMATION_UNAVAILABLE_NOTE,
  RadarService,
  type CategoryMarketPort,
  type SolanaActivityPort,
} from "./radarService";

const NOW = () => new Date("2026-12-04T12:00:00.000Z");
const SPIKING_MINT = "So11111111111111111111111111111111111111112";

function token(id: string, marketCapUsd: number, priceChange24hPct: number): TailTokenMetric {
  return {
    id,
    symbol: id.toUpperCase(),
    name: id,
    marketCapUsd,
    volume24hUsd: marketCapUsd * 0.05,
    priceChange24hPct,
  };
}

/** A sector whose CoinGecko volume is 3x its baseline: a clear volume spike. */
const spikingSector: NarrativeSector = {
  slug: "solana-memes",
  name: "Solana Memes",
  marketCapUsd: 1_150_000_000,
  volume24hUsd: 120_000_000,
  volumeBaseline24hUsd: 40_000_000,
  marketCapChange24hPct: 4,
  topAssets: [
    token("bonk", 620_000_000, 2.4),
    token("wif", 410_000_000, 1.1),
    token("popcat", 76_000_000, 3.2),
    token("mew", 44_000_000, -1.5),
  ],
  mints: [SPIKING_MINT],
  trendingSymbols: [],
};

function marketOf(sectors: readonly NarrativeSector[]): CategoryMarketPort {
  return { loadSectors: () => Promise.resolve(sectors) };
}

function activityOf(
  signatureCount: number,
  baselineSignatureCount: number,
): SolanaActivityPort & { requested: string[][] } {
  const requested: string[][] = [];
  return {
    requested,
    loadActivity: (mints) => {
      requested.push([...mints]);
      const samples: OnChainActivitySample[] = mints.map((mint) => ({
        mint,
        signatureCount,
        baselineSignatureCount,
        windowSeconds: 3_600,
        sampledAt: "2026-12-04T12:00:00.000Z",
      }));
      return Promise.resolve(samples);
    },
  };
}

function serviceWith(activityPort: SolanaActivityPort, sectors = [spikingSector]): RadarService {
  return new RadarService({ marketPort: marketOf(sectors), activityPort, now: NOW });
}

describe("RadarService on-chain evidence", () => {
  it("reports zero/zero signatures on a volume spike as unavailable, not as CEX-only divergence", async () => {
    const snapshot = await serviceWith(activityOf(0, 0)).listNarratives();

    expect(snapshot.narratives).toHaveLength(1);
    expect(snapshot.narratives[0]?.volumeSpikeRatio).toBe(3);
    expect(snapshot.narratives[0]?.confirmation).toBe("MIXED");
    expect(snapshot.onChainConfirmationAvailable).toBe(false);
    expect(snapshot.onChainConfirmationNote).toBe(ONCHAIN_CONFIRMATION_UNAVAILABLE_NOTE);
    expect(snapshot.onChainConfirmationNote).toContain("mainnet");

    const divergent = await serviceWith(activityOf(0, 0)).listNarratives("CEX_ONLY_DIVERGENCE");
    expect(divergent.narratives).toEqual([]);
  });

  it("reports a sector without any mint as unavailable and never as divergence", async () => {
    const activity = activityOf(0, 0);
    const snapshot = await serviceWith(activity, [
      { ...spikingSector, mints: [] },
    ]).listNarratives();

    expect(snapshot.narratives[0]?.confirmation).toBe("MIXED");
    expect(snapshot.onChainConfirmationAvailable).toBe(false);
    expect(activity.requested).toEqual([[]]);
  });

  it("keeps ONCHAIN_CONFIRMED and the available flag for accelerating signatures", async () => {
    const detail = await serviceWith(activityOf(2_100, 1_300)).getNarrative("solana-memes");

    expect(detail.narrative.confirmation).toBe("ONCHAIN_CONFIRMED");
    expect(detail.onChainConfirmationAvailable).toBe(true);
    expect(detail.onChainConfirmationNote).toBeNull();
  });

  it("keeps CEX_ONLY_DIVERGENCE for flat non-zero signatures", async () => {
    const snapshot = await serviceWith(activityOf(1_000, 1_000)).listNarratives();

    expect(snapshot.narratives[0]?.confirmation).toBe("CEX_ONLY_DIVERGENCE");
    expect(snapshot.onChainConfirmationAvailable).toBe(true);
    expect(snapshot.onChainConfirmationNote).toBeNull();
  });

  it("carries the unavailable flag into exported briefs and keeps their wording honest", async () => {
    const service = serviceWith(activityOf(0, 0));

    const markdown = await service.exportBrief({ format: "markdown" });
    expect(markdown.onChainConfirmationAvailable).toBe(false);
    expect(markdown.markdown).toContain("On-chain confirmation unavailable in this run");

    const thread = await service.exportBrief({ format: "thread" });
    expect(thread.onChainConfirmationAvailable).toBe(false);
    expect(thread.posts.map((post) => post.body).join("\n")).toContain(
      "On-chain confirmation is unavailable",
    );

    const confirmed = await serviceWith(activityOf(1_000, 1_000)).exportBrief({
      format: "markdown",
    });
    expect(confirmed.onChainConfirmationAvailable).toBe(true);
    expect(confirmed.markdown).not.toContain("unavailable in this run");
  });

  it("qualifies exported wording to sampled sectors when only one of two sectors has evidence", async () => {
    const otherMint = "1111111111111111111111111111111111111111";
    const calmAi: NarrativeSector = {
      ...spikingSector,
      slug: "solana-ai",
      name: "Solana AI",
      volume24hUsd: 40_000_000,
      mints: [SPIKING_MINT],
    };
    const calmMemes: NarrativeSector = {
      ...spikingSector,
      slug: "solana-memes",
      name: "Solana Memes",
      volume24hUsd: 40_000_000,
      mints: [otherMint],
    };
    const activity: SolanaActivityPort = {
      loadActivity: (mints) =>
        Promise.resolve(
          mints.map((mint) => ({
            mint,
            signatureCount: mint === SPIKING_MINT ? 1_000 : 0,
            baselineSignatureCount: mint === SPIKING_MINT ? 1_000 : 0,
            windowSeconds: 3_600,
            sampledAt: "2026-12-04T12:00:00.000Z",
          })),
        ),
    };
    const service = serviceWith(activity, [calmAi, calmMemes]);

    const markdown = await service.exportBrief({ format: "markdown" });
    expect(markdown.onChainConfirmationAvailable).toBe(true);
    expect(markdown.markdown).toContain(
      "_no CEX-only divergence detected among sampled sectors (Solana AI); unsampled sectors not assessed_",
    );
    expect(markdown.markdown).not.toContain("_no CEX-only divergence detected_");

    const thread = await service.exportBrief({ format: "thread" });
    expect(thread.onChainConfirmationAvailable).toBe(true);
    const text = thread.posts.map((post) => post.body).join(" ");
    expect(text).toContain(
      "agree across those sampled sectors (Solana AI); sectors without on-chain samples are not assessed.",
    );
    expect(text).not.toContain("agree across the tracked sectors");
    for (const post of thread.posts) {
      expect(post.characterCount).toBeLessThanOrEqual(280);
    }
  });

  it("keeps unqualified exported wording when both sectors have evidence", async () => {
    const otherMint = "1111111111111111111111111111111111111111";
    const calmAi: NarrativeSector = {
      ...spikingSector,
      slug: "solana-ai",
      name: "Solana AI",
      volume24hUsd: 40_000_000,
      mints: [SPIKING_MINT],
    };
    const calmMemes: NarrativeSector = {
      ...spikingSector,
      slug: "solana-memes",
      name: "Solana Memes",
      volume24hUsd: 40_000_000,
      mints: [otherMint],
    };
    const service = serviceWith(activityOf(1_000, 1_000), [calmAi, calmMemes]);

    const markdown = await service.exportBrief({ format: "markdown" });
    expect(markdown.onChainConfirmationAvailable).toBe(true);
    expect(markdown.markdown).toContain("| – | – | – | – | _no CEX-only divergence detected_ |");
    expect(markdown.markdown).not.toContain("among sampled sectors");

    const thread = await service.exportBrief({ format: "thread" });
    const text = thread.posts.map((post) => post.body).join(" ");
    expect(text).toContain(
      "CoinGecko volume moves and Solana on-chain transaction counts agree across the tracked sectors.",
    );
    expect(text).not.toContain("those sampled sectors");
  });
});
