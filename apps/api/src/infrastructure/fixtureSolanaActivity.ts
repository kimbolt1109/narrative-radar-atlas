import type { NarrativeCategorySlug, OnChainActivitySample } from "@narrative-radar/core";

import type { SolanaActivityPort } from "@/domain/radarService";

import { fixtureMints } from "@/lib/solanaMintIds";

/** Fixed sample instant shared with the fixture sector portfolio. */
export const FIXTURE_ACTIVITY_AS_OF = "2026-12-04T12:00:00.000Z";

const SAMPLE_WINDOW_SECONDS = 3600;

interface ActivityProfile {
  /** `getSignaturesForAddress` count observed in the previous window, per mint. */
  baselineSignatureCount: number;
  /** Current-window signatures as a multiple of that baseline. */
  deltaRatio: number;
  mints: number;
}

const ACTIVITY_PROFILES: Record<NarrativeCategorySlug, ActivityProfile> = {
  "solana-ai": { baselineSignatureCount: 1_500, deltaRatio: 1.36, mints: 3 },
  "solana-depin": { baselineSignatureCount: 1_900, deltaRatio: 1.105, mints: 2 },
  "solana-rwa": { baselineSignatureCount: 2_550, deltaRatio: 1.04, mints: 2 },
  "solana-gaming": { baselineSignatureCount: 1_200, deltaRatio: 0.9, mints: 2 },
  "solana-memes": { baselineSignatureCount: 3_100, deltaRatio: 0.98, mints: 2 },
};

const UNKNOWN_MINT_PROFILE: ActivityProfile = {
  baselineSignatureCount: 500,
  deltaRatio: 1,
  mints: 1,
};

/**
 * Fixture on-chain activity: solana-ai transactions accelerate with the CoinGecko
 * volume spike (on-chain confirmed), solana-memes keeps transaction counts flat
 * while its volume spikes (CEX-only divergence), and the rest sit in between.
 */
export function buildFixtureActivity(): readonly OnChainActivitySample[] {
  const samples: OnChainActivitySample[] = [];
  for (const [slug, profile] of Object.entries(ACTIVITY_PROFILES)) {
    for (const mint of fixtureMints(slug, profile.mints)) {
      samples.push(toSample(mint, profile));
    }
  }
  return samples;
}

export function createFixtureSolanaActivity(): SolanaActivityPort {
  const samples = buildFixtureActivity();
  const byMint = new Map(samples.map((sample) => [sample.mint, sample]));
  return {
    loadActivity: (mints) => {
      const requested = mints.map(
        (mint) => byMint.get(mint) ?? toSample(mint, UNKNOWN_MINT_PROFILE),
      );
      return Promise.resolve(requested);
    },
  };
}

function toSample(mint: string, profile: ActivityProfile): OnChainActivitySample {
  return {
    mint,
    signatureCount: Math.round(profile.baselineSignatureCount * profile.deltaRatio),
    baselineSignatureCount: profile.baselineSignatureCount,
    windowSeconds: SAMPLE_WINDOW_SECONDS,
    sampledAt: FIXTURE_ACTIVITY_AS_OF,
  };
}
