import type {
  ConfirmationStatus,
  NarrativeSector,
  OnChainActivitySample,
  SectorVelocityScore,
  TailTokenMetric,
} from "./models";

/** Market cap ceiling (USD) below which a token belongs to the sector tail. */
export const TAIL_MARKET_CAP_CEILING_USD = 100_000_000;

/** Number of largest tokens treated as the sector's large-cap leaders. */
export const LARGE_CAP_LEADER_COUNT = 2;

/** Volume spike ratio above which the CoinGecko move counts as a spike. */
export const VOLUME_SPIKE_THRESHOLD_RATIO = 1.5;

/** On-chain transaction delta ratio that confirms a volume spike. */
export const ONCHAIN_CONFIRMATION_THRESHOLD_RATIO = 1.15;

/** On-chain transaction delta ratio still considered flat. */
export const ONCHAIN_FLAT_THRESHOLD_RATIO = 1.05;

/** Composite momentum weights: breadth, velocity and confirmation. */
export const MOMENTUM_WEIGHTS = {
  breadth: 0.4,
  velocity: 0.35,
  confirmation: 0.25,
} as const;

const VELOCITY_Z_CLAMP = 3;
const DIFFERENCE_EPSILON = 1e-9;

export interface TurnoverBaseline {
  /** Median 24h volume / market cap across the baseline cohort. */
  median: number;
  /** Population standard deviation of that turnover across the cohort. */
  standardDeviation: number;
  /** Number of sectors that contributed to the baseline. */
  sampleSize: number;
}

export interface SectorScoringInput {
  sector: NarrativeSector;
  baseline: TurnoverBaseline;
  onChainSamples: readonly OnChainActivitySample[];
  computedAt: string;
}

interface BreadthBreakdown {
  tailBreadthRatio: number;
  largeCapAdvanceRatio: number;
  advancingTailTokens: number;
  tailTokenCount: number;
}

export function isTailToken(token: TailTokenMetric): boolean {
  return token.marketCapUsd < TAIL_MARKET_CAP_CEILING_USD;
}

export function computeTurnoverRatio(sector: NarrativeSector): number {
  if (!(sector.marketCapUsd > 0)) {
    return 0;
  }
  return sector.volume24hUsd / sector.marketCapUsd;
}

export function computeVolumeSpikeRatio(sector: NarrativeSector): number {
  if (!(sector.volumeBaseline24hUsd > 0)) {
    return 1;
  }
  return sector.volume24hUsd / sector.volumeBaseline24hUsd;
}

export function deriveTurnoverBaseline(sectors: readonly NarrativeSector[]): TurnoverBaseline {
  const turnovers = sectors.map(computeTurnoverRatio).filter((value) => Number.isFinite(value));
  if (turnovers.length === 0) {
    return { median: 0, standardDeviation: 0, sampleSize: 0 };
  }
  const sorted = [...turnovers].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
      : (sorted[middle] ?? 0);
  const mean = sorted.reduce((total, value) => total + value, 0) / sorted.length;
  const variance = sorted.reduce((total, value) => total + (value - mean) ** 2, 0) / sorted.length;
  return {
    median: round(median, 6),
    standardDeviation: round(Math.sqrt(variance), 6),
    sampleSize: sorted.length,
  };
}

export function describeBreadth(sector: NarrativeSector): BreadthBreakdown {
  const ranked = [...sector.topAssets].sort(
    (left, right) => right.marketCapUsd - left.marketCapUsd,
  );
  const leaderIds = new Set(ranked.slice(0, LARGE_CAP_LEADER_COUNT).map((token) => token.id));
  const largeCaps = ranked.filter((token) => leaderIds.has(token.id));
  const tailTokens = ranked.filter((token) => !leaderIds.has(token.id) && isTailToken(token));
  const advancingTail = tailTokens.filter((token) => token.priceChange24hPct > 0).length;
  const advancingLargeCaps = largeCaps.filter((token) => token.priceChange24hPct > 0).length;
  return {
    tailBreadthRatio: tailTokens.length === 0 ? 0 : advancingTail / tailTokens.length,
    largeCapAdvanceRatio: largeCaps.length === 0 ? 0 : advancingLargeCaps / largeCaps.length,
    advancingTailTokens: advancingTail,
    tailTokenCount: tailTokens.length,
  };
}

/**
 * Tail Breadth Index: share of sub-$100M tail tokens advancing, damped when the
 * sector's top-2 large caps carry the move. 0 means one large cap leads with a
 * flat tail, 1 means broad tail rotation with no large-cap leadership.
 */
export function computeTailBreadthIndex(sector: NarrativeSector): number {
  const breadth = describeBreadth(sector);
  return round(clamp01(breadth.tailBreadthRatio * (1 - 0.5 * breadth.largeCapAdvanceRatio)), 4);
}

export function computeTurnoverVelocityZScore(
  sector: NarrativeSector,
  baseline: TurnoverBaseline,
): number {
  if (!(baseline.standardDeviation > DIFFERENCE_EPSILON)) {
    return 0;
  }
  const z = (computeTurnoverRatio(sector) - baseline.median) / baseline.standardDeviation;
  return round(Number.isFinite(z) ? z : 0, 4);
}

/**
 * True when the samples hold at least one signature in either window. Zero against
 * zero (or an empty sample set) is silence, for example mainnet mints read on a
 * devnet RPC, and carries no evidence in either direction.
 */
export function hasOnChainEvidence(samples: readonly OnChainActivitySample[]): boolean {
  return samples.some(
    (sample) => Math.max(0, sample.signatureCount) + Math.max(0, sample.baselineSignatureCount) > 0,
  );
}

/** Neutral ratio (1) when nothing was observed; callers gate on `hasOnChainEvidence`. */
export function computeOnChainDeltaRatio(samples: readonly OnChainActivitySample[]): number {
  let current = 0;
  let baseline = 0;
  for (const sample of samples) {
    current += Math.max(0, sample.signatureCount);
    baseline += Math.max(0, sample.baselineSignatureCount);
  }
  if (!(baseline > 0)) {
    return current > 0 ? ONCHAIN_CONFIRMATION_THRESHOLD_RATIO : 1;
  }
  return round(current / baseline, 4);
}

export function classifyConfirmation(
  volumeSpikeRatio: number,
  onChainDeltaRatio: number,
): ConfirmationStatus {
  if (volumeSpikeRatio < VOLUME_SPIKE_THRESHOLD_RATIO) {
    return onChainDeltaRatio >= ONCHAIN_CONFIRMATION_THRESHOLD_RATIO
      ? "ONCHAIN_CONFIRMED"
      : "MIXED";
  }
  if (onChainDeltaRatio < ONCHAIN_FLAT_THRESHOLD_RATIO) {
    return "CEX_ONLY_DIVERGENCE";
  }
  if (onChainDeltaRatio >= ONCHAIN_CONFIRMATION_THRESHOLD_RATIO) {
    return "ONCHAIN_CONFIRMED";
  }
  return "MIXED";
}

export function computeMomentumScore(
  tailBreadthIndex: number,
  turnoverVelocityZScore: number,
  confirmation: ConfirmationStatus,
): number {
  const velocityComponent = clamp01(
    (turnoverVelocityZScore + VELOCITY_Z_CLAMP) / (2 * VELOCITY_Z_CLAMP),
  );
  const confirmationComponent =
    confirmation === "ONCHAIN_CONFIRMED" ? 1 : confirmation === "MIXED" ? 0.6 : 0.25;
  const composite =
    MOMENTUM_WEIGHTS.breadth * tailBreadthIndex +
    MOMENTUM_WEIGHTS.velocity * velocityComponent +
    MOMENTUM_WEIGHTS.confirmation * confirmationComponent;
  return round(clamp01(composite) * 100, 1);
}

export function scoreSector(input: SectorScoringInput): SectorVelocityScore {
  const { sector, baseline, onChainSamples, computedAt } = input;
  const breadth = describeBreadth(sector);
  const tailBreadthIndex = round(
    clamp01(breadth.tailBreadthRatio * (1 - 0.5 * breadth.largeCapAdvanceRatio)),
    4,
  );
  const turnoverVelocityZScore = computeTurnoverVelocityZScore(sector, baseline);
  const volumeSpikeRatio = round(computeVolumeSpikeRatio(sector), 4);
  const onChainDeltaRatio = computeOnChainDeltaRatio(onChainSamples);
  // No signatures at all (no sampled mint, or zero current and zero baseline) means no
  // on-chain evidence either way: never claim divergence or confirmation from silence.
  const confirmation = hasOnChainEvidence(onChainSamples)
    ? classifyConfirmation(volumeSpikeRatio, onChainDeltaRatio)
    : "MIXED";
  return {
    slug: sector.slug,
    name: sector.name,
    marketCapUsd: sector.marketCapUsd,
    volume24hUsd: sector.volume24hUsd,
    tailBreadthIndex,
    turnoverVelocityZScore,
    volumeSpikeRatio,
    onChainDeltaRatio,
    confirmation,
    momentumScore: computeMomentumScore(tailBreadthIndex, turnoverVelocityZScore, confirmation),
    advancingTailTokens: breadth.advancingTailTokens,
    tailTokenCount: breadth.tailTokenCount,
    trendingSymbols: sector.trendingSymbols,
    computedAt,
  };
}

export function scoreSectors(
  inputs: readonly SectorScoringInput[],
): readonly SectorVelocityScore[] {
  return inputs.map(scoreSector).sort((left, right) => right.momentumScore - left.momentumScore);
}

export function isDivergent(score: SectorVelocityScore): boolean {
  return score.confirmation === "CEX_ONLY_DIVERGENCE";
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}
