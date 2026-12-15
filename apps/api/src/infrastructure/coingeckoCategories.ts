import type {
  NarrativeCategorySlug,
  NarrativeSector,
  TailTokenMetric,
} from "@narrative-radar/core";

import type { CategoryMarketPort } from "@/domain/radarService";

import { UpstreamError } from "@/lib/errors";
import type { CoinGeckoApiTier } from "@/config";
import type { Logger } from "@/lib/logger";

export interface CoinGeckoCategoriesOptions {
  /** Null only on the keyless `public` tier. */
  apiKey: string | null;
  tier: CoinGeckoApiTier;
  /** Defaults to the public API host for `demo` and the pro host for `pro`. */
  baseUrl?: string;
  /** Injected so tests never touch the network. */
  fetchImpl?: typeof fetch;
  /** Search results refreshed from cache for this long. */
  cacheTtlMs?: number;
  /** Delays between retries when the upstream answers 429. */
  retryDelaysMs?: readonly number[];
  /** Pause before every request after the first; defaults to a gap only on the public tier. */
  requestGapMs?: number;
  /** Operator-maintained CoinGecko coin id to SPL mint map for on-chain sampling. */
  mintRegistry?: Readonly<Record<string, string>>;
  /**
   * Keep only coins CoinGecko lists on the Solana platform (`/coins/list?include_platform=true`),
   * size each sector from those coins, and take their SPL mints from the same list.
   */
  solanaOnly?: boolean;
  now?: () => number;
  log?: Logger;
}

/** CoinGecko category ids backing each tracked Solana narrative. */
export const CATEGORY_IDS: Readonly<Record<NarrativeCategorySlug, string>> = {
  "solana-depin": "depin",
  "solana-ai": "artificial-intelligence",
  "solana-rwa": "real-world-assets-rwa",
  "solana-gaming": "gaming",
  "solana-memes": "solana-meme-coins",
};

const CATEGORY_NAMES: Readonly<Record<NarrativeCategorySlug, string>> = {
  "solana-depin": "Solana DePIN",
  "solana-ai": "Solana AI",
  "solana-rwa": "Solana RWA",
  "solana-gaming": "Solana Gaming",
  "solana-memes": "Solana Memes",
};

const DEMO_BASE_URL = "https://api.coingecko.com/api/v3";
const PRO_BASE_URL = "https://pro-api.coingecko.com/api/v3";
const DEFAULT_CACHE_TTL_MS = 60_000;
const DEFAULT_RETRY_DELAYS_MS: readonly number[] = [500, 1_500];
/** The keyless public host rate-limits per minute, so back off for longer there. */
export const PUBLIC_RETRY_DELAYS_MS: readonly number[] = [2_000, 6_000, 15_000, 30_000];
/** Spacing between keyless public-host requests, so one refresh stays under its per-minute cap. */
export const PUBLIC_REQUEST_GAP_MS = 4_000;
const MAX_TRACKED_MINTS_PER_SECTOR = 3;
const MARKET_PAGE_SIZE = 100;
/** A wider page when filtering to Solana, since cross-chain categories lose many rows. */
const SOLANA_FILTER_PAGE_SIZE = 250;
/** The coin-to-platform list changes slowly and is large, so refresh it rarely. */
const PLATFORM_CACHE_TTL_MS = 6 * 60 * 60 * 1_000;

interface CacheEntry {
  expiresAt: number;
  value: readonly NarrativeSector[];
}

/**
 * Live CoinGecko v3 adapter: `/coins/categories` for sector totals,
 * `/coins/markets` for the tail token universe, `/search/trending` for momentum
 * context, with tier headers, 429 retries and a short response cache.
 *
 * A 24h trailing volume baseline is not served by the v3 endpoints, so the
 * adapter keeps a rolling in-memory history of category volumes and compares
 * each refresh against the median of earlier refreshes. Until history exists the
 * baseline equals the current volume (spike ratio 1, no spike claimed).
 */
export class CoinGeckoCategories implements CategoryMarketPort {
  private readonly options: Required<Omit<CoinGeckoCategoriesOptions, "log" | "baseUrl">> & {
    baseUrl: string;
    log: Logger | undefined;
  };
  private cache: CacheEntry | null = null;
  private hasRequested = false;
  private solanaMints: { expiresAt: number; value: ReadonlyMap<string, string> } | null = null;
  private readonly volumeHistory = new Map<NarrativeCategorySlug, number[]>();

  constructor(options: CoinGeckoCategoriesOptions) {
    this.options = {
      apiKey: options.apiKey,
      tier: options.tier,
      baseUrl: options.baseUrl ?? (options.tier === "pro" ? PRO_BASE_URL : DEMO_BASE_URL),
      fetchImpl: options.fetchImpl ?? fetch,
      cacheTtlMs: options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS,
      retryDelaysMs:
        options.retryDelaysMs ??
        (options.tier === "public" ? PUBLIC_RETRY_DELAYS_MS : DEFAULT_RETRY_DELAYS_MS),
      mintRegistry: options.mintRegistry ?? {},
      solanaOnly: options.solanaOnly ?? false,
      requestGapMs: options.requestGapMs ?? (options.tier === "public" ? PUBLIC_REQUEST_GAP_MS : 0),
      now: options.now ?? Date.now,
      log: options.log,
    };
  }

  async loadSectors(): Promise<readonly NarrativeSector[]> {
    const cached = this.cache;
    if (cached !== null && cached.expiresAt > this.options.now()) {
      return cached.value;
    }
    const solanaMints = this.options.solanaOnly ? await this.loadSolanaMints() : null;
    const pageSize = solanaMints === null ? MARKET_PAGE_SIZE : SOLANA_FILTER_PAGE_SIZE;
    const categories = await this.requestJson("/coins/categories");
    const trending = await this.loadTrendingSymbols();
    const sectors: NarrativeSector[] = [];
    for (const slug of Object.keys(CATEGORY_IDS) as NarrativeCategorySlug[]) {
      const categoryId = CATEGORY_IDS[slug];
      const category = findCategory(categories, categoryId);
      if (category === null) {
        this.options.log?.warn("CoinGecko category missing from /coins/categories", { slug });
        continue;
      }
      const markets = await this.requestJson(
        `/coins/markets?vs_currency=usd&category=${encodeURIComponent(categoryId)}&order=market_cap_desc&per_page=${pageSize}&page=1`,
      );
      sectors.push(this.toSector(slug, category, markets, trending, solanaMints));
    }
    this.cache = { expiresAt: this.options.now() + this.options.cacheTtlMs, value: sectors };
    return sectors;
  }

  private toSector(
    slug: NarrativeCategorySlug,
    category: Readonly<Record<string, unknown>>,
    markets: unknown,
    trendingSymbols: ReadonlySet<string>,
    solanaMints: ReadonlyMap<string, string> | null,
  ): NarrativeSector {
    const allRows = Array.isArray(markets) ? markets : [];
    const rows =
      solanaMints === null
        ? allRows
        : allRows.filter((row) => solanaMints.has(asString(asRecord(row).id, "")));
    const topAssets: TailTokenMetric[] = rows.map((row) => {
      const record = asRecord(row);
      return {
        id: asString(record.id, ""),
        symbol: asString(record.symbol, "").toUpperCase(),
        name: asString(record.name, ""),
        marketCapUsd: asNumber(record.market_cap, 0),
        volume24hUsd: asNumber(record.total_volume, 0),
        priceChange24hPct: asNumber(record.price_change_percentage_24h, 0),
      };
    });
    // Solana-only: CoinGecko's category totals span every chain, so size the sector
    // from the Solana-listed coins actually sampled instead.
    const volume24hUsd =
      solanaMints === null
        ? asNumber(category.volume_24h, 0)
        : sumBy(topAssets, (token) => token.volume24hUsd);
    const marketCapUsd =
      solanaMints === null
        ? asNumber(category.market_cap, 0)
        : sumBy(topAssets, (token) => token.marketCapUsd);
    const marketCapChange24hPct =
      solanaMints === null
        ? asNumber(category.market_cap_change_24h, 0)
        : weightedPriceChange(topAssets);
    const mints = this.resolveMints(topAssets, solanaMints);
    const mappedTrending = topAssets
      .map((token) => token.symbol)
      .filter((symbol) => trendingSymbols.has(symbol))
      .slice(0, 5);
    return {
      slug,
      name: CATEGORY_NAMES[slug],
      marketCapUsd,
      volume24hUsd,
      volumeBaseline24hUsd: this.trailingBaseline(slug, volume24hUsd),
      marketCapChange24hPct,
      topAssets,
      mints,
      trendingSymbols: mappedTrending,
    };
  }

  private resolveMints(
    topAssets: readonly TailTokenMetric[],
    solanaMints: ReadonlyMap<string, string> | null,
  ): readonly string[] {
    const mints: string[] = [];
    for (const token of topAssets) {
      const mint = this.options.mintRegistry[token.id] ?? solanaMints?.get(token.id);
      if (mint !== undefined && !mints.includes(mint)) {
        mints.push(mint);
      }
      if (mints.length >= MAX_TRACKED_MINTS_PER_SECTOR) {
        break;
      }
    }
    return mints;
  }

  private trailingBaseline(slug: NarrativeCategorySlug, volume24hUsd: number): number {
    const history = this.volumeHistory.get(slug) ?? [];
    const ordered = [...history].sort((left, right) => left - right);
    const middle = Math.floor(ordered.length / 2);
    const previous =
      ordered.length === 0
        ? volume24hUsd
        : ordered.length % 2 === 0
          ? ((ordered[middle - 1] ?? 0) + (ordered[middle] ?? 0)) / 2
          : (ordered[middle] ?? volume24hUsd);
    history.push(volume24hUsd);
    this.volumeHistory.set(slug, history.slice(-24));
    return previous > 0 ? previous : volume24hUsd;
  }

  private async loadSolanaMints(): Promise<ReadonlyMap<string, string>> {
    const cached = this.solanaMints;
    if (cached !== null && cached.expiresAt > this.options.now()) {
      return cached.value;
    }
    const payload = await this.requestJson("/coins/list?include_platform=true");
    const mints = new Map<string, string>();
    for (const coin of Array.isArray(payload) ? payload : []) {
      const record = asRecord(coin);
      const mint = asString(asRecord(record.platforms).solana, "");
      const id = asString(record.id, "");
      if (id !== "" && mint !== "") {
        mints.set(id, mint);
      }
    }
    this.solanaMints = { expiresAt: this.options.now() + PLATFORM_CACHE_TTL_MS, value: mints };
    return mints;
  }

  private async loadTrendingSymbols(): Promise<ReadonlySet<string>> {
    const payload = await this.requestJson("/search/trending");
    const coins = Array.isArray(asRecord(payload).coins)
      ? (asRecord(payload).coins as unknown[])
      : [];
    const symbols = coins
      .map((coin) => asString(asRecord(asRecord(coin).item).symbol, ""))
      .filter((symbol) => symbol !== "")
      .map((symbol) => symbol.toUpperCase());
    return new Set(symbols);
  }

  private async requestJson(path: string): Promise<unknown> {
    const apiKey = this.options.tier === "public" ? null : this.options.apiKey;
    const headers: Record<string, string> = {
      accept: "application/json",
      ...(apiKey === null
        ? {}
        : this.options.tier === "pro"
          ? { "x-cg-pro-api-key": apiKey }
          : { "x-cg-demo-api-key": apiKey }),
    };
    const url = `${this.options.baseUrl}${path}`;
    const gap = this.options.requestGapMs;
    if (this.hasRequested && gap > 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, gap));
    }
    this.hasRequested = true;
    let attempt = 0;
    for (;;) {
      const response = await this.options.fetchImpl(url, { headers });
      if (response.status === 429) {
        const delay = this.options.retryDelaysMs[attempt];
        if (delay === undefined) {
          throw new UpstreamError(`CoinGecko rate limited ${path} and retries are exhausted`);
        }
        this.options.log?.warn("CoinGecko replied 429; retrying", { path, delayMs: delay });
        attempt += 1;
        await new Promise<void>((resolve) => setTimeout(resolve, delay));
        continue;
      }
      if (!response.ok) {
        throw new UpstreamError(`CoinGecko replied ${response.status} for ${path}`);
      }
      try {
        return (await response.json()) as unknown;
      } catch (error) {
        throw new UpstreamError(`CoinGecko returned invalid JSON for ${path}`, { cause: error });
      }
    }
  }
}

function findCategory(
  categories: unknown,
  categoryId: string,
): Readonly<Record<string, unknown>> | null {
  if (!Array.isArray(categories)) {
    return null;
  }
  for (const entry of categories) {
    const record = asRecord(entry);
    if (asString(record.id, "") === categoryId) {
      return record;
    }
  }
  return null;
}

function sumBy(
  tokens: readonly TailTokenMetric[],
  pick: (token: TailTokenMetric) => number,
): number {
  return tokens.reduce((total, token) => total + pick(token), 0);
}

/** Market-cap-weighted 24h price change of the sampled coins (0 when nothing was sampled). */
function weightedPriceChange(tokens: readonly TailTokenMetric[]): number {
  const totalCap = sumBy(tokens, (token) => token.marketCapUsd);
  if (!(totalCap > 0)) {
    return 0;
  }
  return sumBy(tokens, (token) => token.marketCapUsd * token.priceChange24hPct) / totalCap;
}

function asRecord(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Readonly<Record<string, unknown>>)
    : {};
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}
