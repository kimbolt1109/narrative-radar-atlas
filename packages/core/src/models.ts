export type NarrativeCategorySlug =
  "solana-depin" | "solana-ai" | "solana-rwa" | "solana-gaming" | "solana-memes";

export interface TailTokenMetric {
  id: string;
  symbol: string;
  name: string;
  marketCapUsd: number;
  volume24hUsd: number;
  priceChange24hPct: number;
}

export interface NarrativeSector {
  slug: NarrativeCategorySlug;
  name: string;
  marketCapUsd: number;
  volume24hUsd: number;
  volumeBaseline24hUsd: number;
  marketCapChange24hPct: number;
  topAssets: readonly TailTokenMetric[];
  mints: readonly string[];
  trendingSymbols: readonly string[];
}

export interface OnChainActivitySample {
  mint: string;
  signatureCount: number;
  baselineSignatureCount: number;
  windowSeconds: number;
  sampledAt: string;
}

export type ConfirmationStatus = "ONCHAIN_CONFIRMED" | "MIXED" | "CEX_ONLY_DIVERGENCE";

export interface SectorVelocityScore {
  slug: NarrativeCategorySlug;
  name: string;
  marketCapUsd: number;
  volume24hUsd: number;
  tailBreadthIndex: number;
  turnoverVelocityZScore: number;
  volumeSpikeRatio: number;
  onChainDeltaRatio: number;
  confirmation: ConfirmationStatus;
  momentumScore: number;
  advancingTailTokens: number;
  tailTokenCount: number;
  trendingSymbols: readonly string[];
  computedAt: string;
}

export interface PublishedBrief {
  title: string;
  generatedAt: string;
  markdown: string;
  attribution: string;
  attributionUrl: string;
}

export interface SocialThreadPost {
  index: number;
  body: string;
  characterCount: number;
}
