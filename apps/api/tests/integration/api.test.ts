import { readdirSync, readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";

import type { Express } from "express";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app";
import { ConfigError, loadConfig } from "@/config";
import type { CategoryMarketPort, SolanaActivityPort } from "@/domain/radarService";
import { createFixtureCategoryMarket } from "@/infrastructure/fixtureCategories";

const FIXED_NOW = () => new Date("2026-12-04T12:00:00.000Z");
const REPO_ROOT = resolve(process.cwd(), "../..");

async function withServer(run: (baseUrl: string) => Promise<void>): Promise<void> {
  const app: Express = createApp(loadConfig({ APP_DATA_MODE: "fixture" }), { now: FIXED_NOW });
  const server = app.listen(0);
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const address = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

interface NarrativeBody {
  slug: string;
  tailBreadthIndex: number;
  turnoverVelocityZScore: number;
  confirmation: string;
  momentumScore: number;
}

describe("GET /api/v1/narratives", () => {
  it("returns momentum-sorted narratives with tail breadth and CoinGecko attribution", async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/narratives`);
      expect(response.status).toBe(200);
      const body = (await readJson(response)) as {
        generatedAt: string;
        attribution: string;
        attributionUrl: string;
        narratives: NarrativeBody[];
      };

      expect(body.attribution).toBe("Data by CoinGecko");
      expect(body.attributionUrl).toBe("https://www.coingecko.com");
      expect(body.generatedAt).toBe("2026-12-04T12:00:00.000Z");
      expect(body.narratives.length).toBeGreaterThanOrEqual(5);
      for (const narrative of body.narratives) {
        expect(typeof narrative.tailBreadthIndex).toBe("number");
        expect(narrative.tailBreadthIndex).toBeGreaterThanOrEqual(0);
        expect(narrative.tailBreadthIndex).toBeLessThanOrEqual(1);
      }
      const scores = body.narratives.map((narrative) => narrative.momentumScore);
      expect(scores).toEqual([...scores].sort((left, right) => right - left));
    });
  });

  it("filters to CEX-only divergence narratives on request", async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/narratives?confirmation=CEX_ONLY_DIVERGENCE`);
      expect(response.status).toBe(200);
      const body = (await readJson(response)) as { narratives: NarrativeBody[] };
      expect(body.narratives.length).toBeGreaterThan(0);
      for (const narrative of body.narratives) {
        expect(narrative.confirmation).toBe("CEX_ONLY_DIVERGENCE");
      }
      expect(body.narratives.map((narrative) => narrative.slug)).toContain("solana-memes");
    });
  });

  it("rejects an unknown confirmation filter", async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/narratives?confirmation=WHALE`);

      expect(response.status).toBe(400);
      const body = (await readJson(response)) as { error: { code: string } };
      expect(body.error.code).toBe("VALIDATION_ERROR");
    });
  });
});

describe("GET /api/v1/narratives/:slug", () => {
  it("returns one scored narrative", async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/narratives/solana-ai`);
      expect(response.status).toBe(200);
      const body = (await readJson(response)) as {
        narrative: NarrativeBody;
        attribution: string;
      };
      expect(body.narrative.slug).toBe("solana-ai");
      expect(body.narrative.confirmation).toBe("ONCHAIN_CONFIRMED");
      expect(body.attribution).toBe("Data by CoinGecko");
    });
  });

  it("returns 404 for a narrative outside the tracked set", async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/narratives/solana-yield`);
      expect(response.status).toBe(404);
      const body = (await readJson(response)) as { error: { code: string } };
      expect(body.error.code).toBe("NOT_FOUND");
    });
  });
});

describe("POST /api/v1/briefs/export", () => {
  it("exports a Markdown brief that credits CoinGecko", async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/briefs/export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format: "markdown", topN: 3 }),
      });
      expect(response.status).toBe(200);
      const body = (await readJson(response)) as {
        format: string;
        markdown: string | null;
        posts: unknown[];
        attribution: string;
      };
      expect(body.format).toBe("markdown");
      expect(typeof body.markdown).toBe("string");
      expect(body.markdown).toContain("Data by CoinGecko");
      expect(body.markdown).toContain("## Methodology");
      expect(body.markdown).toContain("## Anomalies");
      expect(body.attribution).toBe("Data by CoinGecko");
      expect(body.posts).toEqual([]);
    });
  });

  it("exports an X thread with numbered posts", async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/briefs/export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format: "thread" }),
      });
      expect(response.status).toBe(200);
      const body = (await readJson(response)) as {
        markdown: string | null;
        posts: { index: number; body: string; characterCount: number }[];
      };
      expect(body.markdown).toBeNull();
      expect(body.posts.length).toBeGreaterThanOrEqual(3);
      expect(body.posts[0]?.index).toBe(1);
      expect(body.posts.at(-1)?.body).toContain("Data by CoinGecko");
    });
  });

  it("rejects an unsupported export format", async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/v1/briefs/export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format: "carousel" }),
      });

      expect(response.status).toBe(400);
    });
  });
});

describe("on-chain confirmation availability", () => {
  const SPIKING_MINT_SAMPLER: SolanaActivityPort = {
    loadActivity: (mints) =>
      Promise.resolve(
        mints.map((mint) => ({
          mint,
          signatureCount: 0,
          baselineSignatureCount: 0,
          windowSeconds: 3_600,
          sampledAt: "2026-12-04T12:00:00.000Z",
        })),
      ),
  };

  function liveConfig() {
    return loadConfig({ APP_DATA_MODE: "live", APP_COINGECKO_API_KEY: "test-key-not-real" });
  }

  async function withApp(app: Express, run: (baseUrl: string) => Promise<void>): Promise<void> {
    const server = app.listen(0);
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const address = server.address() as AddressInfo;
    try {
      await run(`http://127.0.0.1:${address.port}`);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }

  async function liveMarketWithoutRegistry(): Promise<CategoryMarketPort> {
    const fixture = createFixtureCategoryMarket();
    const sectors = await fixture.loadSectors();
    return {
      loadSectors: () => Promise.resolve(sectors.map((sector) => ({ ...sector, mints: [] }))),
    };
  }

  it("marks fixture responses as on-chain confirmed capable", async () => {
    await withServer(async (baseUrl) => {
      const body = (await readJson(await fetch(`${baseUrl}/api/v1/narratives`))) as {
        onChainConfirmationAvailable: boolean;
        onChainConfirmationNote: string | null;
      };
      expect(body.onChainConfirmationAvailable).toBe(true);
      expect(body.onChainConfirmationNote).toBeNull();
    });
  });

  it("flags live mode without a mint registry as unavailable on every payload", async () => {
    const app = createApp(liveConfig(), {
      marketPort: await liveMarketWithoutRegistry(),
      now: FIXED_NOW,
    });

    await withApp(app, async (baseUrl) => {
      const list = (await readJson(await fetch(`${baseUrl}/api/v1/narratives`))) as {
        onChainConfirmationAvailable: boolean;
        onChainConfirmationNote: string;
        narratives: NarrativeBody[];
      };
      expect(list.onChainConfirmationAvailable).toBe(false);
      expect(list.onChainConfirmationNote).toContain("unavailable");
      expect(list.onChainConfirmationNote).toContain("mint registry");
      expect(list.narratives.length).toBeGreaterThanOrEqual(5);
      for (const narrative of list.narratives) {
        expect(narrative.confirmation).toBe("MIXED");
      }

      const detail = (await readJson(await fetch(`${baseUrl}/api/v1/narratives/solana-memes`))) as {
        onChainConfirmationAvailable: boolean;
      };
      expect(detail.onChainConfirmationAvailable).toBe(false);

      const exported = (await readJson(
        await fetch(`${baseUrl}/api/v1/briefs/export`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ format: "markdown" }),
        }),
      )) as { onChainConfirmationAvailable: boolean; markdown: string };
      expect(exported.onChainConfirmationAvailable).toBe(false);
      expect(exported.markdown).toContain("On-chain confirmation unavailable in this run");
    });
  });

  it("never reports CEX-only divergence when mainnet mints read zero signatures on devnet", async () => {
    const app = createApp(liveConfig(), {
      marketPort: createFixtureCategoryMarket(),
      activityPort: SPIKING_MINT_SAMPLER,
      now: FIXED_NOW,
    });

    await withApp(app, async (baseUrl) => {
      const body = (await readJson(
        await fetch(`${baseUrl}/api/v1/narratives?confirmation=CEX_ONLY_DIVERGENCE`),
      )) as { onChainConfirmationAvailable: boolean; narratives: NarrativeBody[] };
      expect(body.narratives).toEqual([]);
      expect(body.onChainConfirmationAvailable).toBe(false);

      const all = (await readJson(await fetch(`${baseUrl}/api/v1/narratives`))) as {
        narratives: NarrativeBody[];
      };
      expect(all.narratives.map((narrative) => narrative.confirmation)).not.toContain(
        "CEX_ONLY_DIVERGENCE",
      );
    });
  });
});

describe("GET /health", () => {
  it("reports the configured data mode", async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/health`);
      expect(response.status).toBe(200);
      const body = (await readJson(response)) as { status: string; dataMode: string };
      expect(body.status).toBe("ok");
      expect(body.dataMode).toBe("fixture");
    });
  });
});

describe("loadConfig", () => {
  it("refuses live mode without a CoinGecko API key", () => {
    expect(() => loadConfig({ APP_DATA_MODE: "live" })).toThrow(ConfigError);
  });
});

describe("static compliance", () => {
  it("documents every environment variable and keeps secrets out of git", () => {
    const envExample = readFileSync(resolve(REPO_ROOT, ".env.example"), "utf8");
    const gitignore = readFileSync(resolve(REPO_ROOT, ".gitignore"), "utf8");

    expect(envExample).toContain("APP_DATA_MODE=");
    expect(envExample).toContain("APP_COINGECKO_API_KEY=");
    expect(envExample).toContain("VITE_API_BASE_URL=");
    expect(gitignore.split(/\r?\n/u)).toContain(".env");
  });

  it("never leaks a CoinGecko key or a public abbreviation into the frontend", () => {
    const scanned = [
      ".env.example",
      ".gitignore",
      ...collectWebSourceFiles(resolve(REPO_ROOT, "apps/web/src"), "apps/web/src/"),
    ];
    for (const file of scanned) {
      const content = readFileSync(resolve(REPO_ROOT, file), "utf8");
      expect(content, `${file} must not contain the CoinGecko public abbreviation`).not.toContain(
        "CG-",
      );
      if (file.startsWith("apps/web/src/")) {
        expect(content, `${file} must not read a server secret`).not.toContain("APP_COINGECKO");
        expect(content, `${file} must not read a keyed frontend env var`).not.toContain(
          "VITE_COINGECKO",
        );
      }
    }
  });
});

function collectWebSourceFiles(directory: string, prefix: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const relative = `${prefix}${entry.name}`;
    if (entry.isDirectory()) {
      files.push(...collectWebSourceFiles(resolve(directory, entry.name), `${relative}/`));
    } else if (/\.(ts|tsx|css|html)$/u.test(entry.name)) {
      files.push(relative);
    }
  }
  return files;
}
