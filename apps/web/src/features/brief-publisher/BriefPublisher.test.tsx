import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BriefPublisher } from "./BriefPublisher";

const MARKDOWN = [
  "# Solana long-tail narrative radar",
  "",
  "## Methodology",
  "",
  "Tail Breadth Index, turnover velocity and on-chain confirmation.",
  "",
  "## Anomalies",
  "",
  "| Sector | Volume spike | On-chain tx delta | Flag |",
  "",
  "Data by CoinGecko",
].join("\n");

const THREAD_POSTS = [
  { index: 1, body: "1/ Solana AI leads with momentum 71.4/100.", characterCount: 45 },
  { index: 2, body: "2/ Data by CoinGecko — https://www.coingecko.com", characterCount: 51 },
];

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function exportFetch(body: unknown): typeof fetch {
  return () => Promise.resolve(jsonResponse(body));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("BriefPublisher", () => {
  it("generates a Markdown brief and shows the CoinGecko attribution", async () => {
    const user = userEvent.setup();
    render(
      <BriefPublisher
        apiBaseUrl="http://api.test"
        fetchImpl={exportFetch({
          format: "markdown",
          generatedAt: "2026-12-04T12:00:00.000Z",
          markdown: MARKDOWN,
          posts: [],
          attribution: "Data by CoinGecko",
          attributionUrl: "https://www.coingecko.com",
        })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Generate Markdown brief" }));

    const output = await screen.findByLabelText("Generated brief");
    expect(output).toHaveValue(MARKDOWN);
    expect(screen.getByTestId("coingecko-badge")).toHaveTextContent("Data by CoinGecko");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("generates a numbered X thread post pack", async () => {
    const user = userEvent.setup();
    render(
      <BriefPublisher
        apiBaseUrl="http://api.test"
        fetchImpl={exportFetch({
          format: "thread",
          generatedAt: "2026-12-04T12:00:00.000Z",
          markdown: null,
          posts: THREAD_POSTS,
          attribution: "Data by CoinGecko",
          attributionUrl: "https://www.coingecko.com",
        })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Generate X thread" }));

    const output = await screen.findByLabelText("Generated X thread");
    expect(output).toHaveValue(THREAD_POSTS.map((post) => post.body).join("\n\n"));
    expect(String((output as HTMLTextAreaElement).value)).toContain("Data by CoinGecko");
  });

  it("copies the generated brief to the clipboard", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(
      <BriefPublisher
        apiBaseUrl="http://api.test"
        fetchImpl={exportFetch({
          format: "markdown",
          generatedAt: "2026-12-04T12:00:00.000Z",
          markdown: MARKDOWN,
          posts: [],
          attribution: "Data by CoinGecko",
          attributionUrl: "https://www.coingecko.com",
        })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Generate Markdown brief" }));
    await screen.findByLabelText("Generated brief");
    await user.click(screen.getByRole("button", { name: "Copy" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(MARKDOWN));
    expect(screen.getByText("Copied to clipboard.")).toBeInTheDocument();
  });

  it("downloads the generated brief as a Markdown file", async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => "blob:narrative-radar");
    const revokeObjectURL = vi.fn();
    (URL as unknown as { createObjectURL: () => string }).createObjectURL = createObjectURL;
    (URL as unknown as { revokeObjectURL: (url: string) => void }).revokeObjectURL =
      revokeObjectURL;

    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(
      <BriefPublisher
        apiBaseUrl="http://api.test"
        fetchImpl={exportFetch({
          format: "markdown",
          generatedAt: "2026-12-04T12:00:00.000Z",
          markdown: MARKDOWN,
          posts: [],
          attribution: "Data by CoinGecko",
          attributionUrl: "https://www.coingecko.com",
        })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Generate Markdown brief" }));
    await screen.findByLabelText("Generated brief");
    await user.click(screen.getByRole("button", { name: "Download" }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:narrative-radar");
  });

  it("surfaces a failed export without dropping the attribution", async () => {
    const user = userEvent.setup();
    render(
      <BriefPublisher
        apiBaseUrl="http://api.test"
        fetchImpl={() => Promise.reject(new Error("upstream offline"))}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Generate Markdown brief" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("upstream offline");
    expect(screen.getByTestId("coingecko-badge")).toHaveTextContent("Data by CoinGecko");
    expect(screen.queryByLabelText("Generated brief")).not.toBeInTheDocument();
  });
});
