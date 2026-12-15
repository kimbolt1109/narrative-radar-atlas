import type {
  NarrativeCategorySlug,
  PublishedBrief,
  SectorVelocityScore,
  SocialThreadPost,
} from "./models";

export const COINGECKO_ATTRIBUTION = "Data by CoinGecko";
export const COINGECKO_ATTRIBUTION_URL = "https://www.coingecko.com";
export const SOCIAL_POST_CHARACTER_LIMIT = 280;

const DEFAULT_TOP_NARRATIVES = 5;

export interface BriefOptions {
  /** ISO timestamp rendered into the brief; defaults to the newest score timestamp. */
  generatedAt?: string;
  title?: string;
  /** How many narratives the ranking table shows. */
  topN?: number;
  /**
   * False when no Solana signatures were sampled for any sector. The brief then says so
   * instead of implying that on-chain activity agrees with CoinGecko volume (default true).
   */
  onChainConfirmationAvailable?: boolean;
  /**
   * Slugs of sectors with at least one evidence-bearing on-chain sample this run
   * (per-sector `hasOnChainEvidence`). When supplied and partial, the brief qualifies
   * its no-divergence wording to those sectors (default: assume all sampled).
   */
  onChainEvidenceSectorSlugs?: readonly NarrativeCategorySlug[];
}

const ONCHAIN_UNAVAILABLE_METHOD_NOTE =
  "- **On-chain confirmation unavailable in this run** — no Solana transaction signatures were sampled, so every sector is classified `MIXED` (no evidence) and no CEX-only divergence or on-chain confirmation is claimed.";
const ONCHAIN_UNAVAILABLE_ANOMALY_ROW =
  "| – | – | – | – | _on-chain confirmation unavailable: divergence cannot be assessed_ |";
const ONCHAIN_UNAVAILABLE_THREAD_POST =
  "On-chain confirmation is unavailable in this run (no Solana transaction signatures were sampled), so no sector is classified as on-chain confirmed or CEX-only divergent.";

export function renderMarkdownBrief(
  scores: readonly SectorVelocityScore[],
  options: BriefOptions = {},
): PublishedBrief {
  const ranked = rankScores(scores);
  const generatedAt = options.generatedAt ?? ranked[0]?.computedAt ?? new Date(0).toISOString();
  const title = options.title ?? "Solana long-tail narrative radar";
  const topN = options.topN ?? DEFAULT_TOP_NARRATIVES;
  const divergent = ranked.filter((score) => score.confirmation === "CEX_ONLY_DIVERGENCE");
  const isOnChainAvailable = options.onChainConfirmationAvailable !== false;
  const sampledNames = resolvePartialSampledNames(ranked, options.onChainEvidenceSectorSlugs);

  const lines: string[] = [
    `# ${title}`,
    "",
    `_Tail breadth, turnover velocity and on-chain confirmation for Solana narratives._`,
    "",
    `Generated: ${generatedAt}`,
    "",
    "## Methodology",
    "",
    `- **Tail Breadth Index (TBI)** — share of sub-$100M tail tokens advancing in the sector, damped when the move is carried by its top-2 large caps. 0 = single large-cap leadership, 1 = broad tail rotation.`,
    `- **Turnover Velocity Z-Score** — 24h volume ÷ market cap for the sector, expressed in standard deviations from the cross-sector baseline.`,
    `- **On-Chain Confirmation** — CoinGecko volume spike ratio (24h volume vs trailing baseline) crossed with Solana RPC \`getSignaturesForAddress\` activity: \`ONCHAIN_CONFIRMED\`, \`MIXED\`, or \`CEX_ONLY_DIVERGENCE\` when volume spikes while on-chain transactions stay flat.`,
    ...(isOnChainAvailable ? [] : [ONCHAIN_UNAVAILABLE_METHOD_NOTE]),
    `- **Narrative Momentum Score** — 0-100 composite (40% breadth, 35% velocity, 25% confirmation).`,
    "",
    "## Narrative ranking",
    "",
    "| # | Sector | TBI | Turnover z | Confirmation | Momentum |",
    "| - | ------ | --- | ---------- | ------------ | -------- |",
  ];

  if (ranked.length === 0) {
    lines.push("| – | _no scored narratives in this window_ | – | – | – | – |");
  } else {
    ranked.slice(0, Math.max(1, topN)).forEach((score, index) => {
      lines.push(
        `| ${index + 1} | ${score.name} | ${formatRatio(score.tailBreadthIndex)} | ${formatSigned(score.turnoverVelocityZScore)} | ${score.confirmation} | ${score.momentumScore.toFixed(1)} |`,
      );
    });
  }

  lines.push(
    "",
    "## Anomalies",
    "",
    "| Sector | Volume spike | On-chain tx delta | Flag | Read |",
    "| ------ | ------------ | ----------------- | ---- | ---- |",
  );

  if (divergent.length === 0) {
    lines.push(
      !isOnChainAvailable
        ? ONCHAIN_UNAVAILABLE_ANOMALY_ROW
        : sampledNames === null
          ? "| – | – | – | – | _no CEX-only divergence detected_ |"
          : `| – | – | – | – | _no CEX-only divergence detected among sampled sectors${sampledNames.length > 0 ? ` (${sampledNames.join(", ")})` : ""}; unsampled sectors not assessed_ |`,
    );
  } else {
    for (const score of divergent) {
      lines.push(
        `| ${score.name} | ${score.volumeSpikeRatio.toFixed(2)}x | ${score.onChainDeltaRatio.toFixed(2)}x | ${score.confirmation} | Volume is spiking on CoinGecko while Solana transactions stay flat — treat as listing-driven, not on-chain demand. |`,
      );
    }
  }

  lines.push(
    "",
    "## Trending on CoinGecko",
    "",
    formatTrending(ranked),
    "",
    "---",
    "",
    `[${COINGECKO_ATTRIBUTION}](${COINGECKO_ATTRIBUTION_URL})`,
    "",
  );

  return {
    title,
    generatedAt,
    markdown: lines.join("\n"),
    attribution: COINGECKO_ATTRIBUTION,
    attributionUrl: COINGECKO_ATTRIBUTION_URL,
  };
}

export function renderSocialThread(
  scores: readonly SectorVelocityScore[],
  options: BriefOptions = {},
): readonly SocialThreadPost[] {
  const ranked = rankScores(scores);
  const topN = options.topN ?? DEFAULT_TOP_NARRATIVES;
  const isOnChainAvailable = options.onChainConfirmationAvailable !== false;
  const sampledNames = resolvePartialSampledNames(ranked, options.onChainEvidenceSectorSlugs);
  const leader = ranked[0];
  const divergent = ranked
    .filter((score) => score.confirmation === "CEX_ONLY_DIVERGENCE")
    .slice(0, 2);
  const broadest = [...ranked]
    .sort((left, right) => right.tailBreadthIndex - left.tailBreadthIndex)
    .slice(0, 2)
    .filter((score) => score.tailBreadthIndex > 0);

  const draft: string[] = [];
  draft.push(
    leader === undefined
      ? `Solana long-tail narrative radar: no scored sectors in this window yet. Wire the radar to the CoinGecko categories endpoint.`
      : `Solana long-tail narrative radar — ${leader.name} leads with a momentum score of ${leader.momentumScore.toFixed(1)}/100, Tail Breadth Index ${formatRatio(leader.tailBreadthIndex)} and turnover z ${formatSigned(leader.turnoverVelocityZScore)} (${leader.confirmation}).`,
  );
  draft.push(
    divergent.length === 0
      ? isOnChainAvailable
        ? sampledNames === null
          ? `No CEX-only divergence this window: CoinGecko volume moves and Solana on-chain transaction counts agree across the tracked sectors.`
          : `No CEX-only divergence this window: CoinGecko volume moves and Solana on-chain transaction counts agree across those sampled sectors${sampledNames.length > 0 ? ` (${sampledNames.join(", ")})` : ""}; sectors without on-chain samples are not assessed.`
        : ONCHAIN_UNAVAILABLE_THREAD_POST
      : `CEX-only divergence: ${divergent.map((score) => `${score.name} (${score.volumeSpikeRatio.toFixed(2)}x volume, ${score.onChainDeltaRatio.toFixed(2)}x txs)`).join(", ")}. CoinGecko volume is spiking while Solana transactions stay flat.`,
  );
  if (broadest.length > 0) {
    draft.push(
      `Broadest tail rotation: ${broadest.map((score) => `${score.name} (TBI ${formatRatio(score.tailBreadthIndex)}, ${score.advancingTailTokens}/${score.tailTokenCount} tail tokens advancing)`).join("; ")}.`,
    );
  }
  draft.push(
    `Monitored sectors: ${ranked
      .slice(0, Math.max(1, topN))
      .map((score) => score.slug)
      .join(
        ", ",
      )}. Method: tail breadth, turnover velocity vs the cross-sector baseline, and Solana RPC confirmation. ${COINGECKO_ATTRIBUTION} — ${COINGECKO_ATTRIBUTION_URL}`,
  );

  return draft
    .map((text, position) => truncate(`${position + 1}/ ${text}`, SOCIAL_POST_CHARACTER_LIMIT))
    .map((body, index) => ({ index: index + 1, body, characterCount: body.length }));
}

/**
 * Sampled-sector names when coverage is partial, or null for the unqualified wording:
 * no list supplied (legacy callers), no ranked sectors, or every ranked slug sampled.
 */
function resolvePartialSampledNames(
  ranked: readonly SectorVelocityScore[],
  evidenceSlugs: readonly NarrativeCategorySlug[] | undefined,
): readonly string[] | null {
  if (evidenceSlugs === undefined || ranked.length === 0) {
    return null;
  }
  const evidence = new Set(evidenceSlugs);
  if (ranked.every((score) => evidence.has(score.slug))) {
    return null;
  }
  const names: string[] = [];
  for (const score of ranked) {
    if (evidence.has(score.slug) && !names.includes(score.name)) {
      names.push(score.name);
    }
  }
  return names;
}

function rankScores(scores: readonly SectorVelocityScore[]): readonly SectorVelocityScore[] {
  return [...scores].sort((left, right) => right.momentumScore - left.momentumScore);
}

function formatTrending(scores: readonly SectorVelocityScore[]): string {
  const trending = scores
    .flatMap((score) => score.trendingSymbols)
    .filter((symbol, index, all) => all.indexOf(symbol) === index)
    .slice(0, 10);
  return trending.length === 0
    ? "_No CoinGecko trending tokens mapped to the tracked narratives yet._"
    : `Trending tickers mapped into these narratives: ${trending.join(", ")}.`;
}

function formatRatio(value: number): string {
  return value.toFixed(2);
}

function formatSigned(value: number): string {
  const rounded = value.toFixed(2);
  return value > 0 ? `+${rounded}` : rounded;
}

function truncate(value: string, limit: number): string {
  if (value.length <= limit) {
    return value;
  }
  return `${value.slice(0, limit - 1).trimEnd()}…`;
}
