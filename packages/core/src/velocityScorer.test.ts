import { describe, expect, it } from "vitest";

import type { NarrativeSector, OnChainActivitySample, TailTokenMetric } from "./models";
import {
  classifyConfirmation,
  computeTailBreadthIndex,
  computeTurnoverVelocityZScore,
  deriveTurnoverBaseline,
  hasOnChainEvidence,
  scoreSector,
  TAIL_MARKET_CAP_CEILING_USD,
} from "./velocityScorer";

const COMPUTED_AT = "2026-12-04T12:00:00.000Z";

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

function sector(
  topAssets: readonly TailTokenMetric[],
  overrides: Partial<NarrativeSector> = {},
): NarrativeSector {
  const marketCapUsd = topAssets.reduce((total, asset) => total + asset.marketCapUsd, 0);
  return {
    slug: "solana-ai",
    name: "Solana AI",
    marketCapUsd,
    volume24hUsd: marketCapUsd * 0.1,
    volumeBaseline24hUsd: marketCapUsd * 0.1,
    marketCapChange24hPct: 1,
    topAssets,
    mints: ["So11111111111111111111111111111111111111112"],
    trendingSymbols: [],
    ...overrides,
  };
}

function samples(
  signatureCount: number,
  baselineSignatureCount: number,
): readonly OnChainActivitySample[] {
  return [
    {
      mint: "So11111111111111111111111111111111111111112",
      signatureCount,
      baselineSignatureCount,
      windowSeconds: 3600,
      sampledAt: COMPUTED_AT,
    },
  ];
}

describe("computeTailBreadthIndex", () => {
  it("reports a low Tail Breadth Index when one large cap advances and the tail is flat", () => {
    const input = sector([
      token("render", 620_000_000, 9.2),
      token("grass", 410_000_000, -1.4),
      token("swarms", 80_000_000, 0),
      token("nos", 55_000_000, 0),
      token("agent", 22_000_000, 0),
    ]);

    expect(computeTailBreadthIndex(input)).toBe(0);
  });

  it("reports a high Tail Breadth Index when the tail rotates broadly without large-cap leadership", () => {
    const input = sector([
      token("render", 620_000_000, -2.2),
      token("grass", 410_000_000, -3.1),
      token("swarms", 80_000_000, 12.4),
      token("nos", 55_000_000, 8.1),
      token("agent", 22_000_000, 6.2),
      token("snai", 12_000_000, 4.4),
    ]);

    expect(computeTailBreadthIndex(input)).toBe(1);
  });

  it("excludes tokens at or above the $100M tail ceiling from the tail breadth count", () => {
    const input = sector([
      token("render", 620_000_000, -1),
      token("grass", 410_000_000, -1),
      token("border", TAIL_MARKET_CAP_CEILING_USD, 15),
      token("nos", 55_000_000, -2),
    ]);

    expect(computeTailBreadthIndex(input)).toBe(0);
  });
});

describe("scoreSector", () => {
  it("flags CEX_ONLY_DIVERGENCE for a CoinGecko volume spike with flat Solana RPC tx counts", () => {
    const input = sector(
      [
        token("render", 620_000_000, 2.4),
        token("grass", 410_000_000, 1.1),
        token("swarms", 76_000_000, 3.2),
        token("nos", 44_000_000, -1.5),
      ],
      { volume24hUsd: 120_000_000, volumeBaseline24hUsd: 40_000_000 },
    );

    const score = scoreSector({
      sector: input,
      baseline: { median: 0.1, standardDeviation: 0.02, sampleSize: 5 },
      onChainSamples: samples(1_000, 1_000),
      computedAt: COMPUTED_AT,
    });

    expect(score.volumeSpikeRatio).toBe(3);
    expect(score.onChainDeltaRatio).toBe(1);
    expect(score.confirmation).toBe("CEX_ONLY_DIVERGENCE");
    expect(score.computedAt).toBe(COMPUTED_AT);
  });

  it("confirms momentum on-chain when volume spikes and Solana transactions accelerate", () => {
    const input = sector(
      [
        token("render", 620_000_000, 0.4),
        token("grass", 410_000_000, 1.1),
        token("swarms", 76_000_000, 9.2),
      ],
      { volume24hUsd: 90_000_000, volumeBaseline24hUsd: 30_000_000 },
    );

    const score = scoreSector({
      sector: input,
      baseline: { median: 0.08, standardDeviation: 0.03, sampleSize: 5 },
      onChainSamples: samples(2_100, 1_300),
      computedAt: COMPUTED_AT,
    });

    expect(score.confirmation).toBe("ONCHAIN_CONFIRMED");
    expect(score.tailBreadthIndex).toBeGreaterThan(0);
    expect(score.momentumScore).toBeGreaterThan(0);
    expect(score.momentumScore).toBeLessThanOrEqual(100);
  });

  it("stays MIXED when volume spikes without a clear on-chain signal", () => {
    expect(classifyConfirmation(1.8, 1.1)).toBe("MIXED");
    expect(classifyConfirmation(1.1, 1.4)).toBe("ONCHAIN_CONFIRMED");
    expect(classifyConfirmation(1.8, 0.9)).toBe("CEX_ONLY_DIVERGENCE");
  });
});

describe("computeTurnoverVelocityZScore", () => {
  const tokens = [token("a", 10_000_000, 1)];

  it("measures turnover in standard deviations above or below the baseline median", () => {
    const hot = sector(tokens, { marketCapUsd: 1_000, volume24hUsd: 100 });
    const cold = sector(tokens, { marketCapUsd: 1_000, volume24hUsd: 25 });
    const baseline = { median: 0.05, standardDeviation: 0.025, sampleSize: 5 };

    expect(computeTurnoverVelocityZScore(hot, baseline)).toBeCloseTo(2, 4);
    expect(computeTurnoverVelocityZScore(cold, baseline)).toBeCloseTo(-1, 4);
  });

  it("returns 0 instead of an infinite score when the baseline has no dispersion", () => {
    const flat = sector(tokens, { marketCapUsd: 1_000, volume24hUsd: 100 });

    expect(
      computeTurnoverVelocityZScore(flat, { median: 0.05, standardDeviation: 0, sampleSize: 1 }),
    ).toBe(0);
  });
});

describe("deriveTurnoverBaseline", () => {
  it("measures median and dispersion of turnover across sectors", () => {
    const baseline = deriveTurnoverBaseline([
      sector([token("a", 10_000_000, 1)], {
        slug: "solana-depin",
        marketCapUsd: 1_000,
        volume24hUsd: 100,
      }),
      sector([token("b", 10_000_000, 1)], {
        slug: "solana-gaming",
        marketCapUsd: 1_000,
        volume24hUsd: 200,
      }),
      sector([token("c", 10_000_000, 1)], {
        slug: "solana-rwa",
        marketCapUsd: 1_000,
        volume24hUsd: 300,
      }),
    ]);

    expect(baseline.sampleSize).toBe(3);
    expect(baseline.median).toBe(0.2);
    expect(baseline.standardDeviation).toBeCloseTo(0.0816, 3);
  });
});

describe("scoreSector without on-chain evidence", () => {
  const spikingSector = sector(
    [
      token("render", 620_000_000, 2.4),
      token("grass", 410_000_000, 1.1),
      token("swarms", 76_000_000, 3.2),
      token("nos", 44_000_000, -1.5),
    ],
    { volume24hUsd: 120_000_000, volumeBaseline24hUsd: 40_000_000 },
  );
  const baseline = { median: 0.1, standardDeviation: 0.02, sampleSize: 5 };

  function scoreWith(onChainSamples: readonly OnChainActivitySample[]) {
    return scoreSector({
      sector: spikingSector,
      baseline,
      onChainSamples,
      computedAt: COMPUTED_AT,
    });
  }

  it("treats zero current and zero baseline signatures as no evidence, never as divergence", () => {
    const silent = scoreWith(samples(0, 0));

    expect(silent.volumeSpikeRatio).toBe(3);
    expect(silent.confirmation).toBe("MIXED");
    expect(silent.confirmation).not.toBe("CEX_ONLY_DIVERGENCE");
    expect(silent.confirmation).not.toBe("ONCHAIN_CONFIRMED");
  });

  it("scores zero/zero samples exactly like an empty sample set", () => {
    const silent = scoreWith([...samples(0, 0), ...samples(0, 0)]);
    const empty = scoreWith([]);

    expect(silent).toEqual(empty);
    expect(silent.confirmation).toBe("MIXED");
  });

  it("keeps ONCHAIN_CONFIRMED for real accelerating signatures even beside a silent mint", () => {
    expect(scoreWith(samples(2_100, 1_300)).confirmation).toBe("ONCHAIN_CONFIRMED");
    expect(scoreWith([...samples(0, 0), ...samples(2_100, 1_300)]).confirmation).toBe(
      "ONCHAIN_CONFIRMED",
    );
  });

  it("keeps CEX_ONLY_DIVERGENCE for flat non-zero signatures even beside a silent mint", () => {
    expect(scoreWith(samples(1_000, 1_000)).confirmation).toBe("CEX_ONLY_DIVERGENCE");
    expect(scoreWith([...samples(0, 0), ...samples(1_000, 1_000)]).confirmation).toBe(
      "CEX_ONLY_DIVERGENCE",
    );
  });

  it("keeps CEX_ONLY_DIVERGENCE when real activity collapses to zero signatures", () => {
    expect(scoreWith(samples(0, 800)).confirmation).toBe("CEX_ONLY_DIVERGENCE");
  });
});

describe("hasOnChainEvidence", () => {
  it("is false for no samples and for samples without any signature", () => {
    expect(hasOnChainEvidence([])).toBe(false);
    expect(hasOnChainEvidence(samples(0, 0))).toBe(false);
    expect(hasOnChainEvidence([...samples(0, 0), ...samples(-5, 0)])).toBe(false);
  });

  it("is true as soon as either window holds a signature", () => {
    expect(hasOnChainEvidence(samples(1, 0))).toBe(true);
    expect(hasOnChainEvidence(samples(0, 1))).toBe(true);
    expect(hasOnChainEvidence([...samples(0, 0), ...samples(10, 10)])).toBe(true);
  });
});
