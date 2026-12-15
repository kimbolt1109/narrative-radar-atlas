import {
  COINGECKO_ATTRIBUTION,
  COINGECKO_ATTRIBUTION_URL,
  deriveTurnoverBaseline,
  hasOnChainEvidence,
  renderMarkdownBrief,
  renderSocialThread,
  scoreSector,
  type ConfirmationStatus,
  type NarrativeCategorySlug,
  type NarrativeSector,
  type OnChainActivitySample,
  type SectorVelocityScore,
  type SocialThreadPost,
} from "@narrative-radar/core";

import { NotFoundError, ValidationError } from "@/lib/errors";

export type ConfirmationFilter = ConfirmationStatus | "ALL";
export type BriefFormat = "markdown" | "thread";

export const CONFIRMATION_FILTERS: readonly ConfirmationFilter[] = [
  "ALL",
  "ONCHAIN_CONFIRMED",
  "CEX_ONLY_DIVERGENCE",
];

/** Port: sector-level market data for the five Solana narrative categories. */
export interface CategoryMarketPort {
  loadSectors(): Promise<readonly NarrativeSector[]>;
}

/** Port: Solana on-chain transaction velocity per SPL mint. */
export interface SolanaActivityPort {
  loadActivity(mints: readonly string[]): Promise<readonly OnChainActivitySample[]>;
}

/**
 * Whether the scores rest on any Solana signature evidence. False means every sector is
 * classified `MIXED` (no evidence) and no divergence or confirmation claim is being made.
 */
export interface OnChainConfirmationReport {
  onChainConfirmationAvailable: boolean;
  onChainConfirmationNote: string | null;
}

export const ONCHAIN_CONFIRMATION_UNAVAILABLE_NOTE =
  "On-chain confirmation is unavailable: no Solana transaction signatures were sampled for any sector, so every sector is classified MIXED (no evidence). Live mode needs a curated mainnet mint registry and a mainnet APP_SOLANA_RPC_URL; see the README.";

export interface RadarSnapshot extends OnChainConfirmationReport {
  generatedAt: string;
  narratives: readonly SectorVelocityScore[];
  attribution: string;
  attributionUrl: string;
}

export interface NarrativeDetail extends OnChainConfirmationReport {
  generatedAt: string;
  narrative: SectorVelocityScore;
  attribution: string;
  attributionUrl: string;
}

export interface BriefExportRequest {
  format: BriefFormat;
  topN?: number;
}

export interface BriefExport extends OnChainConfirmationReport {
  format: BriefFormat;
  generatedAt: string;
  markdown: string | null;
  posts: readonly SocialThreadPost[];
  attribution: string;
  attributionUrl: string;
}

export interface RadarServiceOptions {
  marketPort: CategoryMarketPort;
  activityPort: SolanaActivityPort;
  /** Injected clock, so tests stay deterministic. */
  now?: () => Date;
  log?: { warn(message: string, meta?: Readonly<Record<string, unknown>>): void };
}

export function isConfirmationFilter(value: unknown): value is ConfirmationFilter {
  return (
    value === "ALL" ||
    value === "ONCHAIN_CONFIRMED" ||
    value === "MIXED" ||
    value === "CEX_ONLY_DIVERGENCE"
  );
}

export function isBriefFormat(value: unknown): value is BriefFormat {
  return value === "markdown" || value === "thread";
}

const DEFAULT_BRIEF_TOP_N = 5;
const NARRATIVE_SLUGS: readonly NarrativeCategorySlug[] = [
  "solana-depin",
  "solana-ai",
  "solana-rwa",
  "solana-gaming",
  "solana-memes",
];

/** Orchestrates sector velocity scoring and brief/thread export over the two ports. */
export class RadarService {
  private readonly marketPort: CategoryMarketPort;
  private readonly activityPort: SolanaActivityPort;
  private readonly clock: () => Date;
  private readonly log: { warn(message: string, meta?: Readonly<Record<string, unknown>>): void };

  constructor(options: RadarServiceOptions) {
    this.marketPort = options.marketPort;
    this.activityPort = options.activityPort;
    this.clock = options.now ?? (() => new Date());
    this.log = options.log ?? { warn: () => undefined };
  }

  async listNarratives(filter: ConfirmationFilter = "ALL"): Promise<RadarSnapshot> {
    const { scores, onChain } = await this.scoreAll();
    const narratives =
      filter === "ALL" ? scores : scores.filter((score) => score.confirmation === filter);
    return {
      generatedAt: this.clock().toISOString(),
      narratives,
      ...onChain,
      attribution: COINGECKO_ATTRIBUTION,
      attributionUrl: COINGECKO_ATTRIBUTION_URL,
    };
  }

  async getNarrative(slug: string): Promise<NarrativeDetail> {
    const { scores, onChain } = await this.scoreAll();
    const narrative = scores.find((score) => score.slug === slug);
    if (narrative === undefined) {
      throw new NotFoundError(`unknown narrative "${slug}"`);
    }
    return {
      generatedAt: this.clock().toISOString(),
      narrative,
      ...onChain,
      attribution: COINGECKO_ATTRIBUTION,
      attributionUrl: COINGECKO_ATTRIBUTION_URL,
    };
  }

  async exportBrief(request: BriefExportRequest): Promise<BriefExport> {
    const topN = request.topN ?? DEFAULT_BRIEF_TOP_N;
    if (!Number.isInteger(topN) || topN < 1 || topN > NARRATIVE_SLUGS.length) {
      throw new ValidationError(
        `topN must be an integer between 1 and ${NARRATIVE_SLUGS.length}, got "${String(request.topN)}"`,
      );
    }
    const { scores, onChain, onChainEvidenceSectorSlugs } = await this.scoreAll();
    const generatedAt = this.clock().toISOString();
    const renderOptions = {
      generatedAt,
      topN,
      onChainConfirmationAvailable: onChain.onChainConfirmationAvailable,
      onChainEvidenceSectorSlugs,
    };
    if (request.format === "thread") {
      const posts = renderSocialThread(scores, renderOptions);
      return {
        format: "thread",
        generatedAt,
        markdown: null,
        posts,
        ...onChain,
        attribution: COINGECKO_ATTRIBUTION,
        attributionUrl: COINGECKO_ATTRIBUTION_URL,
      };
    }
    const brief = renderMarkdownBrief(scores, renderOptions);
    return {
      format: "markdown",
      generatedAt,
      markdown: brief.markdown,
      posts: [],
      ...onChain,
      attribution: brief.attribution,
      attributionUrl: brief.attributionUrl,
    };
  }

  private async scoreAll(): Promise<ScoredRun> {
    const sectors = await this.marketPort.loadSectors();
    if (sectors.length === 0) {
      this.log.warn("market port returned no sectors; scoring an empty narrative set");
      return {
        scores: [],
        onChain: describeOnChainConfirmation([]),
        onChainEvidenceSectorSlugs: [],
      };
    }
    const baseline = deriveTurnoverBaseline(sectors);
    const mints = sectors.flatMap((sector) => [...sector.mints]);
    const samples = await this.activityPort.loadActivity(mints);
    const computedAt = this.clock().toISOString();
    const scored = sectors.map((sector) => {
      const onChainSamples = samples.filter((sample) => sector.mints.includes(sample.mint));
      return {
        score: scoreSector({ sector, baseline, onChainSamples, computedAt }),
        slug: sector.slug,
        hasEvidence: hasOnChainEvidence(onChainSamples),
      };
    });
    const scores = scored
      .map(({ score }) => score)
      .sort((left, right) => right.momentumScore - left.momentumScore);
    const onChainEvidenceSectorSlugs = scored
      .filter(({ hasEvidence }) => hasEvidence)
      .map(({ slug }) => slug);
    return { scores, onChain: describeOnChainConfirmation(samples), onChainEvidenceSectorSlugs };
  }
}

interface ScoredRun {
  scores: readonly SectorVelocityScore[];
  onChain: OnChainConfirmationReport;
  onChainEvidenceSectorSlugs: readonly NarrativeCategorySlug[];
}

function describeOnChainConfirmation(
  samples: readonly OnChainActivitySample[],
): OnChainConfirmationReport {
  const isAvailable = hasOnChainEvidence(samples);
  return {
    onChainConfirmationAvailable: isAvailable,
    onChainConfirmationNote: isAvailable ? null : ONCHAIN_CONFIRMATION_UNAVAILABLE_NOTE,
  };
}
