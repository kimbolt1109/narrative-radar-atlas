import { describe, expect, it } from "vitest";

import type { SectorVelocityScore } from "./models";
import { renderMarkdownBrief, renderSocialThread } from "./briefPublisher";

const GENERATED_AT = "2026-12-04T12:00:00.000Z";

function score(
  slug: SectorVelocityScore["slug"],
  name: string,
  overrides: Partial<SectorVelocityScore> = {},
): SectorVelocityScore {
  return {
    slug,
    name,
    marketCapUsd: 1_500_000_000,
    volume24hUsd: 210_000_000,
    tailBreadthIndex: 0.75,
    turnoverVelocityZScore: 1.84,
    volumeSpikeRatio: 2.69,
    onChainDeltaRatio: 1.36,
    confirmation: "ONCHAIN_CONFIRMED",
    momentumScore: 71.4,
    advancingTailTokens: 5,
    tailTokenCount: 5,
    trendingSymbols: ["RENDER"],
    computedAt: GENERATED_AT,
    ...overrides,
  };
}

const scores: readonly SectorVelocityScore[] = [
  score("solana-ai", "Solana AI"),
  score("solana-memes", "Solana Memes", {
    tailBreadthIndex: 0.3,
    turnoverVelocityZScore: 2.42,
    volumeSpikeRatio: 2.4,
    onChainDeltaRatio: 0.98,
    confirmation: "CEX_ONLY_DIVERGENCE",
    momentumScore: 52.1,
    advancingTailTokens: 2,
    tailTokenCount: 5,
  }),
  score("solana-rwa", "Solana RWA", {
    tailBreadthIndex: 0,
    turnoverVelocityZScore: -0.42,
    volumeSpikeRatio: 1.31,
    onChainDeltaRatio: 1.04,
    confirmation: "MIXED",
    momentumScore: 24.3,
    advancingTailTokens: 0,
    tailTokenCount: 3,
  }),
];

describe("renderMarkdownBrief", () => {
  it("renders the methodology summary, the anomaly table and the CoinGecko attribution", () => {
    const brief = renderMarkdownBrief(scores, { generatedAt: GENERATED_AT });

    expect(brief.markdown).toContain("## Methodology");
    expect(brief.markdown).toContain("Tail Breadth Index");
    expect(brief.markdown).toContain("Turnover Velocity Z-Score");
    expect(brief.markdown).toContain("getSignaturesForAddress");
    expect(brief.markdown).toContain("## Anomalies");
    expect(brief.markdown).toContain("| Sector | Volume spike | On-chain tx delta | Flag |");
    expect(brief.markdown).toContain("Solana Memes");
    expect(brief.markdown).toContain("CEX_ONLY_DIVERGENCE");
    expect(brief.markdown).toContain("Data by CoinGecko");
    expect(brief.markdown).toContain("https://www.coingecko.com");
    expect(brief.generatedAt).toBe(GENERATED_AT);
    expect(brief.attribution).toBe("Data by CoinGecko");
    expect(brief.attributionUrl).toBe("https://www.coingecko.com");
  });

  it("ranks narratives by momentum and honours the topN window", () => {
    const brief = renderMarkdownBrief(scores, { generatedAt: GENERATED_AT, topN: 2 });

    const rows = brief.markdown.split("\n").filter((line) => /^\| \d+ \| Solana /u.test(line));
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain("Solana AI");
    expect(rows[1]).toContain("Solana Memes");
    expect(brief.markdown).not.toContain("| Solana RWA |");
  });

  it("keeps the attribution when no narrative has been scored yet", () => {
    const brief = renderMarkdownBrief([], { generatedAt: GENERATED_AT });

    expect(brief.markdown).toContain("_no scored narratives in this window_");
    expect(brief.markdown).toContain("no CEX-only divergence");
    expect(brief.markdown).toContain("Data by CoinGecko");
  });
});

describe("renderSocialThread", () => {
  it("produces numbered posts under the character limit with divergence callouts", () => {
    const posts = renderSocialThread(scores, { generatedAt: GENERATED_AT });

    expect(posts.length).toBeGreaterThanOrEqual(3);
    posts.forEach((post, position) => {
      expect(post.index).toBe(position + 1);
      expect(post.body.length).toBeLessThanOrEqual(280);
      expect(post.characterCount).toBe(post.body.length);
    });
    expect(posts[0]?.body).toContain("Solana AI");
    expect(posts.some((post) => post.body.includes("CEX-only divergence"))).toBe(true);
    expect(posts.some((post) => post.body.includes("Solana Memes"))).toBe(true);
    expect(posts.at(-1)?.body).toContain("Data by CoinGecko");
    expect(posts.at(-1)?.body).toContain("https://www.coingecko.com");
  });

  it("labels every post with its own position, even when no sector shows tail rotation", () => {
    const flatTail = [
      score("solana-rwa", "Solana RWA", { tailBreadthIndex: 0, confirmation: "MIXED" }),
      score("solana-gaming", "Solana Gaming", {
        tailBreadthIndex: 0,
        confirmation: "MIXED",
        momentumScore: 20,
      }),
    ];

    const posts = renderSocialThread(flatTail, { generatedAt: GENERATED_AT });

    expect(posts).toHaveLength(3);
    expect(posts.map((post) => post.body.split(" ")[0])).toEqual(["1/", "2/", "3/"]);
    expect(posts.at(-1)?.body).toContain("Data by CoinGecko");

    const full = renderSocialThread(scores, { generatedAt: GENERATED_AT });
    expect(full.map((post) => post.body.split(" ")[0])).toEqual(
      full.map((post) => `${post.index}/`),
    );
  });

  it("still credits CoinGecko when there is nothing to report", () => {
    const posts = renderSocialThread([], { generatedAt: GENERATED_AT });

    expect(posts).toHaveLength(3);
    expect(posts[0]?.body).toContain("no scored sectors");
    expect(posts.at(-1)?.body).toContain("Data by CoinGecko");
  });
});

describe("briefs without on-chain evidence", () => {
  const unconfirmed: readonly SectorVelocityScore[] = [
    score("solana-ai", "Solana AI", { confirmation: "MIXED", onChainDeltaRatio: 1 }),
    score("solana-memes", "Solana Memes", {
      confirmation: "MIXED",
      onChainDeltaRatio: 1,
      momentumScore: 52.1,
    }),
  ];

  it("states in the Markdown brief that on-chain confirmation is unavailable", () => {
    const brief = renderMarkdownBrief(unconfirmed, {
      generatedAt: GENERATED_AT,
      onChainConfirmationAvailable: false,
    });

    expect(brief.markdown).toContain("On-chain confirmation unavailable in this run");
    expect(brief.markdown).toContain("divergence cannot be assessed");
    expect(brief.markdown).not.toContain("no CEX-only divergence detected");
    expect(brief.markdown).toContain("Data by CoinGecko");
  });

  it("does not claim that on-chain activity agrees with CoinGecko volume in the thread", () => {
    const posts = renderSocialThread(unconfirmed, {
      generatedAt: GENERATED_AT,
      onChainConfirmationAvailable: false,
    });
    const text = posts.map((post) => post.body).join(" ");

    expect(text).toContain("On-chain confirmation is unavailable");
    expect(text).not.toContain("agree across the tracked sectors");
    for (const post of posts) {
      expect(post.characterCount).toBeLessThanOrEqual(280);
    }
  });

  it("keeps the default wording when on-chain evidence exists", () => {
    const brief = renderMarkdownBrief(scores, { generatedAt: GENERATED_AT });

    expect(brief.markdown).not.toContain("unavailable in this run");
  });
});

describe("briefs with partial on-chain coverage", () => {
  const calm: readonly SectorVelocityScore[] = [
    score("solana-ai", "Solana AI", { confirmation: "MIXED", onChainDeltaRatio: 1 }),
    score("solana-memes", "Solana Memes", {
      confirmation: "MIXED",
      onChainDeltaRatio: 1,
      momentumScore: 52.1,
    }),
  ];

  it("qualifies the Markdown anomaly row to sampled sectors under partial coverage", () => {
    const brief = renderMarkdownBrief(calm, {
      generatedAt: GENERATED_AT,
      onChainEvidenceSectorSlugs: ["solana-ai"],
    });

    const row = brief.markdown
      .split("\n")
      .find((line) => line.includes("no CEX-only divergence detected"));
    expect(row).toBe(
      "| – | – | – | – | _no CEX-only divergence detected among sampled sectors (Solana AI); unsampled sectors not assessed_ |",
    );
    expect(brief.markdown).not.toContain("_no CEX-only divergence detected_");
    expect(brief.markdown).not.toContain("unavailable in this run");
  });

  it("qualifies the thread fallback to sampled sectors under partial coverage", () => {
    const posts = renderSocialThread(calm, {
      generatedAt: GENERATED_AT,
      onChainEvidenceSectorSlugs: ["solana-ai"],
    });
    const text = posts.map((post) => post.body).join(" ");

    expect(text).toContain(
      "CoinGecko volume moves and Solana on-chain transaction counts agree across those sampled sectors (Solana AI); sectors without on-chain samples are not assessed.",
    );
    expect(text).not.toContain("agree across the tracked sectors");
    for (const post of posts) {
      expect(post.characterCount).toBeLessThanOrEqual(280);
    }
  });

  it("keeps today's wording unchanged when evidence covers every ranked sector", () => {
    const options = {
      generatedAt: GENERATED_AT,
      onChainEvidenceSectorSlugs: ["solana-memes", "solana-ai"] as const,
    };
    const brief = renderMarkdownBrief(calm, options);
    const text = renderSocialThread(calm, options)
      .map((post) => post.body)
      .join(" ");

    expect(brief.markdown).toContain("| – | – | – | – | _no CEX-only divergence detected_ |");
    expect(text).toContain(
      "CoinGecko volume moves and Solana on-chain transaction counts agree across the tracked sectors.",
    );
  });

  it("keeps today's wording when no evidence list is supplied (legacy callers)", () => {
    const brief = renderMarkdownBrief(calm, { generatedAt: GENERATED_AT });
    const text = renderSocialThread(calm, { generatedAt: GENERATED_AT })
      .map((post) => post.body)
      .join(" ");

    expect(brief.markdown).toContain("| – | – | – | – | _no CEX-only divergence detected_ |");
    expect(text).toContain(
      "CoinGecko volume moves and Solana on-chain transaction counts agree across the tracked sectors.",
    );
  });

  it("keeps today's empty-brief wording with an empty evidence list and no scores", () => {
    const options = { generatedAt: GENERATED_AT, onChainEvidenceSectorSlugs: [] as const };
    const brief = renderMarkdownBrief([], options);
    const text = renderSocialThread([], options)
      .map((post) => post.body)
      .join(" ");

    expect(brief.markdown).toContain("| – | – | – | – | _no CEX-only divergence detected_ |");
    expect(text).toContain(
      "CoinGecko volume moves and Solana on-chain transaction counts agree across the tracked sectors.",
    );
  });
});
