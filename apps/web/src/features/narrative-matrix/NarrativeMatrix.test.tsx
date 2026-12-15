import type { SectorVelocityScore } from "@narrative-radar/core";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { NarrativeMatrix } from "./NarrativeMatrix";

function score(
  slug: SectorVelocityScore["slug"],
  name: string,
  overrides: Partial<SectorVelocityScore> = {},
): SectorVelocityScore {
  return {
    slug,
    name,
    marketCapUsd: 1_198_000_000,
    volume24hUsd: 214_000_000,
    tailBreadthIndex: 0.75,
    turnoverVelocityZScore: 2.24,
    volumeSpikeRatio: 2.74,
    onChainDeltaRatio: 1.36,
    confirmation: "ONCHAIN_CONFIRMED",
    momentumScore: 71.4,
    advancingTailTokens: 5,
    tailTokenCount: 5,
    trendingSymbols: [],
    computedAt: "2026-12-04T12:00:00.000Z",
    ...overrides,
  };
}

const narratives: readonly SectorVelocityScore[] = [
  score("solana-ai", "Solana AI"),
  score("solana-memes", "Solana Memes", {
    tailBreadthIndex: 0.3,
    turnoverVelocityZScore: 0.51,
    volumeSpikeRatio: 2.4,
    onChainDeltaRatio: 0.98,
    confirmation: "CEX_ONLY_DIVERGENCE",
    momentumScore: 52.1,
    advancingTailTokens: 2,
    tailTokenCount: 4,
  }),
  score("solana-rwa", "Solana RWA", {
    tailBreadthIndex: 0,
    turnoverVelocityZScore: -0.52,
    volumeSpikeRatio: 1.31,
    onChainDeltaRatio: 1.04,
    confirmation: "MIXED",
    momentumScore: 24.3,
    advancingTailTokens: 0,
    tailTokenCount: 2,
  }),
];

function rowOrder(): string[] {
  return screen.getAllByTestId(/^narrative-row-/u).map((row) => row.dataset.testid ?? "");
}

describe("NarrativeMatrix", () => {
  it("renders every ranked narrative with its momentum and confirmation", () => {
    render(<NarrativeMatrix narratives={narratives} />);

    expect(screen.getByRole("heading", { name: "Narrative matrix" })).toBeInTheDocument();
    expect(screen.getByText("Solana AI")).toBeInTheDocument();
    expect(screen.getByText("Solana Memes")).toBeInTheDocument();
    expect(screen.getByText("Solana RWA")).toBeInTheDocument();
    expect(screen.getByText("71.4")).toBeInTheDocument();
    expect(rowOrder()).toEqual([
      "narrative-row-solana-ai",
      "narrative-row-solana-memes",
      "narrative-row-solana-rwa",
    ]);
  });

  it("plots tail breadth against turnover velocity in the SVG scatter", () => {
    render(<NarrativeMatrix narratives={narratives} />);

    expect(
      screen.getByRole("img", { name: "Tail breadth versus turnover velocity" }),
    ).toBeVisible();
    expect(screen.getByTestId("scatter-point-solana-ai")).toBeInTheDocument();
    expect(screen.getByTestId("scatter-point-solana-memes")).toBeInTheDocument();
    expect(screen.getByTestId("scatter-point-solana-rwa")).toBeInTheDocument();
    expect(
      Number(screen.getByTestId("scatter-point-solana-ai").getAttribute("cx")),
    ).toBeGreaterThan(Number(screen.getByTestId("scatter-point-solana-rwa").getAttribute("cx")));
  });

  it("labels every scatter point with its short sector name", () => {
    render(<NarrativeMatrix narratives={narratives} />);

    expect(screen.getByTestId("scatter-label-solana-ai")).toHaveTextContent(/^AI$/);
    for (const narrative of narratives) {
      const label = screen.getByTestId(`scatter-label-${narrative.slug}`);
      expect(label).toHaveTextContent(narrative.name.replace(/^Solana\s+/, ""));
      expect(Number(label.getAttribute("x"))).toBeGreaterThan(
        Number(screen.getByTestId(`scatter-point-${narrative.slug}`).getAttribute("cx")),
      );
    }
  });

  it("filters the matrix down to CEX-only divergence narratives", async () => {
    const user = userEvent.setup();
    render(<NarrativeMatrix narratives={narratives} />);

    await user.click(screen.getByRole("button", { name: "CEX-only divergence" }));

    expect(rowOrder()).toEqual(["narrative-row-solana-memes"]);
    expect(screen.getByTestId("divergence-badge")).toBeInTheDocument();
    expect(screen.queryByTestId("narrative-row-solana-ai")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All" }));

    expect(rowOrder()).toHaveLength(3);
  });

  it("re-sorts the matrix when a column header is clicked", async () => {
    const user = userEvent.setup();
    render(<NarrativeMatrix narratives={narratives} />);

    await user.click(screen.getByRole("button", { name: "Sort by Tail breadth" }));

    expect(rowOrder()).toEqual([
      "narrative-row-solana-ai",
      "narrative-row-solana-memes",
      "narrative-row-solana-rwa",
    ]);

    await user.click(screen.getByRole("button", { name: "Sort by Tail breadth" }));

    expect(rowOrder()).toEqual([
      "narrative-row-solana-rwa",
      "narrative-row-solana-memes",
      "narrative-row-solana-ai",
    ]);
  });

  it("surfaces the CoinGecko attribution badge next to the scores", () => {
    render(<NarrativeMatrix narratives={narratives} />);

    expect(screen.getByTestId("coingecko-badge")).toHaveTextContent("Data by CoinGecko");
  });
});

describe("NarrativeMatrix on-chain availability", () => {
  const mixedOnly: readonly SectorVelocityScore[] = [
    score("solana-memes", "Solana Memes", { confirmation: "MIXED", onChainDeltaRatio: 1 }),
  ];

  it("shows no unavailability notice when on-chain evidence exists", () => {
    render(<NarrativeMatrix narratives={narratives} />);

    expect(screen.queryByTestId("onchain-unavailable")).not.toBeInTheDocument();
  });

  it("states that on-chain confirmation is unavailable instead of implying agreement", () => {
    render(
      <NarrativeMatrix
        narratives={mixedOnly}
        isOnChainConfirmationAvailable={false}
        onChainConfirmationNote="No Solana signatures were sampled in live mode."
      />,
    );

    const notice = screen.getByTestId("onchain-unavailable");
    expect(notice).toHaveTextContent("On-chain confirmation unavailable");
    expect(notice).toHaveTextContent("No Solana signatures were sampled in live mode.");
    expect(notice).toHaveAttribute("role", "status");
  });

  it("falls back to a built-in explanation when the API sends no note", () => {
    render(<NarrativeMatrix narratives={mixedOnly} isOnChainConfirmationAvailable={false} />);

    expect(screen.getByTestId("onchain-unavailable")).toHaveTextContent("no Solana signatures");
  });
});
