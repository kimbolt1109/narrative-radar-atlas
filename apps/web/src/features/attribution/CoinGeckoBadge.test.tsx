import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CoinGeckoBadge } from "./CoinGeckoBadge";

describe("CoinGeckoBadge", () => {
  it("renders the CoinGecko attribution with an outbound link", () => {
    render(<CoinGeckoBadge />);

    const badge = screen.getByTestId("coingecko-badge");
    expect(badge).toHaveTextContent("Data by CoinGecko");
    expect(badge).toHaveAttribute("href", "https://www.coingecko.com");
    expect(badge).toHaveAttribute("target", "_blank");
    expect(badge).toHaveAttribute("rel", "noreferrer noopener");
  });

  it("accepts a custom label and class", () => {
    render(<CoinGeckoBadge label="Source: CoinGecko" className="compact" />);

    const badge = screen.getByTestId("coingecko-badge");
    expect(badge).toHaveTextContent("Source: CoinGecko");
    expect(badge).toHaveClass("cg-badge", "compact");
  });
});
