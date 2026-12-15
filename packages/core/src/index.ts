export type {
  ConfirmationStatus,
  NarrativeCategorySlug,
  NarrativeSector,
  OnChainActivitySample,
  PublishedBrief,
  SectorVelocityScore,
  SocialThreadPost,
  TailTokenMetric,
} from "./models";
export {
  classifyConfirmation,
  computeMomentumScore,
  computeOnChainDeltaRatio,
  computeTailBreadthIndex,
  computeTurnoverRatio,
  computeTurnoverVelocityZScore,
  computeVolumeSpikeRatio,
  deriveTurnoverBaseline,
  hasOnChainEvidence,
  isDivergent,
  isTailToken,
  LARGE_CAP_LEADER_COUNT,
  MOMENTUM_WEIGHTS,
  ONCHAIN_CONFIRMATION_THRESHOLD_RATIO,
  ONCHAIN_FLAT_THRESHOLD_RATIO,
  scoreSector,
  scoreSectors,
  TAIL_MARKET_CAP_CEILING_USD,
  VOLUME_SPIKE_THRESHOLD_RATIO,
} from "./velocityScorer";
export type { SectorScoringInput, TurnoverBaseline } from "./velocityScorer";
export {
  COINGECKO_ATTRIBUTION,
  COINGECKO_ATTRIBUTION_URL,
  renderMarkdownBrief,
  renderSocialThread,
  SOCIAL_POST_CHARACTER_LIMIT,
} from "./briefPublisher";
export type { BriefOptions } from "./briefPublisher";
