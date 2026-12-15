import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { UpstreamError } from "@/lib/errors";

import { CATEGORY_IDS, CoinGeckoCategories } from "./coingeckoCategories";

const now = () => 1_000;

function categoriesPayload(): unknown[] {
  return Object.entries(CATEGORY_IDS).map(([slug, id]) => ({
    id,
    name: slug,
    market_cap: 1_000_000_000,
    volume_24h: 200_000_000,
    market_cap_change_24h: 4.2,
  }));
}

function marketsPayload(): unknown[] {
  return [
    {
      id: "render",
      symbol: "render",
      name: "Render",
      market_cap: 620_000_000,
      total_volume: 31_000_000,
      price_change_percentage_24h: 5.2,
    },
    {
      id: "swarms",
      symbol: "swarms",
      name: "Swarms",
      market_cap: 76_000_000,
      total_volume: 3_800_000,
      price_change_percentage_24h: 12.4,
    },
  ];
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

interface FakeNetwork {
  fetchImpl: typeof fetch;
  calls: { url: string; headers: Record<string, string> }[];
}

function fakeNetwork(rateLimitedCategories = false): FakeNetwork {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  let categoriesCalls = 0;
  const fetchImpl = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, headers: { ...(init?.headers as Record<string, string>) } });
    if (url.includes("/coins/categories")) {
      categoriesCalls += 1;
      if (rateLimitedCategories && categoriesCalls === 1) {
        return Promise.resolve(json({ status: "rate limited" }, 429));
      }
      return Promise.resolve(json(categoriesPayload()));
    }
    if (url.includes("/coins/markets")) {
      return Promise.resolve(json(marketsPayload()));
    }
    if (url.includes("/search/trending")) {
      return Promise.resolve(json({ coins: [{ item: { symbol: "render" } }] }));
    }
    return Promise.resolve(json({ error: "unexpected path" }, 500));
  };
  return { fetchImpl: fetchImpl as typeof fetch, calls };
}

describe("CoinGeckoCategories", () => {
  it("sends no key header on the keyless public tier", async () => {
    const network = fakeNetwork();
    const adapter = new CoinGeckoCategories({
      apiKey: null,
      tier: "public",
      fetchImpl: network.fetchImpl,
      now,
      requestGapMs: 0,
    });

    const sectors = await adapter.loadSectors();

    expect(sectors).toHaveLength(5);
    expect(network.calls[0]?.url).toBe("https://api.coingecko.com/api/v3/coins/categories");
    for (const call of network.calls) {
      expect(call.headers["x-cg-demo-api-key"]).toBeUndefined();
      expect(call.headers["x-cg-pro-api-key"]).toBeUndefined();
    }
  });

  it("keeps only Solana-listed coins, sizes sectors from them and takes their mints", async () => {
    const base = fakeNetwork();
    const calls: string[] = [];
    const fetchImpl = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      calls.push(url);
      if (url.includes("/coins/list")) {
        return Promise.resolve(
          json([
            { id: "render", platforms: { solana: "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof" } },
            { id: "swarms", platforms: { ethereum: "0xabc" } },
          ]),
        );
      }
      return base.fetchImpl(input, init);
    };
    const adapter = new CoinGeckoCategories({
      apiKey: null,
      tier: "public",
      fetchImpl: fetchImpl as typeof fetch,
      now,
      solanaOnly: true,
      requestGapMs: 0,
    });

    const sectors = await adapter.loadSectors();

    expect(calls[0]).toBe("https://api.coingecko.com/api/v3/coins/list?include_platform=true");
    expect(calls.some((url) => url.includes("per_page=250"))).toBe(true);
    const ai = sectors.find((sector) => sector.slug === "solana-ai");
    expect(ai?.topAssets.map((token) => token.symbol)).toEqual(["RENDER"]);
    expect(ai?.marketCapUsd).toBe(620_000_000);
    expect(ai?.volume24hUsd).toBe(31_000_000);
    expect(ai?.marketCapChange24hPct).toBeCloseTo(5.2);
    expect(ai?.mints).toEqual(["rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof"]);

    await adapter.loadSectors();
    expect(calls.filter((url) => url.includes("/coins/list")).length).toBe(1);
  });

  it("spaces keyless public-tier requests by the default gap", async () => {
    vi.useFakeTimers();
    try {
      const network = fakeNetwork();
      const adapter = new CoinGeckoCategories({
        apiKey: null,
        tier: "public",
        fetchImpl: network.fetchImpl,
        now,
      });

      const pending = adapter.loadSectors();
      await vi.advanceTimersByTimeAsync(0);
      expect(network.calls).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(3_999);
      expect(network.calls).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(network.calls).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(60_000);
      await expect(pending).resolves.toHaveLength(5);
    } finally {
      vi.useRealTimers();
    }
  });

  it("waits two seconds before retrying a 429 on the public tier", async () => {
    vi.useFakeTimers();
    try {
      const network = fakeNetwork(true);
      const adapter = new CoinGeckoCategories({
        apiKey: null,
        tier: "public",
        fetchImpl: network.fetchImpl,
        now,
        requestGapMs: 0,
      });
      const categoryCalls = () =>
        network.calls.filter((call) => call.url.includes("/coins/categories")).length;

      const pending = adapter.loadSectors();
      await vi.advanceTimersByTimeAsync(1_999);
      expect(categoryCalls()).toBe(1);
      await vi.advanceTimersByTimeAsync(1);
      await expect(pending).resolves.toHaveLength(5);
      expect(categoryCalls()).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("maps categories, markets and trending into narrative sectors with demo headers", async () => {
    const network = fakeNetwork();
    const adapter = new CoinGeckoCategories({
      apiKey: "demo-key",
      tier: "demo",
      fetchImpl: network.fetchImpl,
      now,
      mintRegistry: { render: "So11111111111111111111111111111111111111112" },
    });

    const sectors = await adapter.loadSectors();

    expect(sectors).toHaveLength(5);
    expect(network.calls).toHaveLength(7);
    expect(network.calls[0]?.url).toBe("https://api.coingecko.com/api/v3/coins/categories");
    expect(network.calls[0]?.headers["x-cg-demo-api-key"]).toBe("demo-key");
    const ai = sectors.find((sector) => sector.slug === "solana-ai");
    expect(ai?.topAssets[0]?.symbol).toBe("RENDER");
    expect(ai?.topAssets[1]?.symbol).toBe("SWARMS");
    expect(ai?.trendingSymbols).toEqual(["RENDER"]);
    expect(ai?.mints).toEqual(["So11111111111111111111111111111111111111112"]);
    expect(ai?.volumeBaseline24hUsd).toBe(200_000_000);
  });

  it("serves repeat calls from the cache inside the TTL", async () => {
    const network = fakeNetwork();
    const adapter = new CoinGeckoCategories({
      apiKey: "demo-key",
      tier: "demo",
      fetchImpl: network.fetchImpl,
      now,
      cacheTtlMs: 60_000,
    });

    await adapter.loadSectors();
    const cached = await adapter.loadSectors();

    expect(cached).toHaveLength(5);
    expect(network.calls).toHaveLength(7);
  });

  it("retries a 429 response with the pro key header", async () => {
    const network = fakeNetwork(true);
    const adapter = new CoinGeckoCategories({
      apiKey: "pro-key",
      tier: "pro",
      fetchImpl: network.fetchImpl,
      now,
      retryDelaysMs: [0],
    });

    const sectors = await adapter.loadSectors();

    expect(sectors).toHaveLength(5);
    expect(network.calls[0]?.url.startsWith("https://pro-api.coingecko.com/api/v3")).toBe(true);
    expect(network.calls[0]?.headers["x-cg-pro-api-key"]).toBe("pro-key");
    expect(network.calls).toHaveLength(8);
  });

  it("surfaces exhausted rate limits as an upstream error", async () => {
    const network = fakeNetwork(true);
    const adapter = new CoinGeckoCategories({
      apiKey: "demo-key",
      tier: "demo",
      fetchImpl: network.fetchImpl,
      now,
      retryDelaysMs: [],
    });

    await expect(adapter.loadSectors()).rejects.toBeInstanceOf(UpstreamError);
  });

  it("finds every tracked sector in the live-recorded categories shape", async () => {
    // Trimmed from a keyless live GET /coins/categories recorded 2026-12-09:
    // the DePIN category id is "depin", not the longer slug used before.
    const recorded: unknown = JSON.parse(
      readFileSync(resolve(process.cwd(), "tests/fixtures/live/cg-categories.json"), "utf8"),
    );
    const fetchImpl = (input: string | URL | Request): Promise<Response> => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.includes("/coins/categories")) return Promise.resolve(json(recorded));
      if (url.includes("/coins/markets")) return Promise.resolve(json(marketsPayload()));
      if (url.includes("/search/trending")) return Promise.resolve(json({ coins: [] }));
      return Promise.resolve(json({ error: "unexpected path" }, 500));
    };
    const adapter = new CoinGeckoCategories({
      apiKey: "demo-key",
      tier: "demo",
      fetchImpl: fetchImpl as typeof fetch,
      now,
    });

    const sectors = await adapter.loadSectors();

    expect(sectors.map((sector) => sector.slug)).toContain("solana-depin");
    expect(sectors).toHaveLength(5);
    expect(sectors.find((sector) => sector.slug === "solana-depin")?.marketCapUsd).toBeCloseTo(
      6_304_214_534.876947,
    );
  });

  it("reports a non-429 upstream failure with its status", async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(json({ error: "boom" }, 400)));
    const adapter = new CoinGeckoCategories({
      apiKey: "demo-key",
      tier: "demo",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now,
    });

    await expect(adapter.loadSectors()).rejects.toThrow(/replied 400/u);
  });
});
