import type {
  NarrativeCategorySlug,
  NarrativeSector,
  TailTokenMetric,
} from "@narrative-radar/core";

import type { CategoryMarketPort } from "@/domain/radarService";

import { fixtureMints } from "@/lib/solanaMintIds";

/** Fixed "as of" instant the fixture portfolio represents. */
export const FIXTURE_CATEGORIES_AS_OF = "2026-12-04T12:00:00.000Z";

interface TokenSpec {
  id: string;
  symbol: string;
  name: string;
  marketCapUsd: number;
  priceChange24hPct: number;
}

interface SectorSpec {
  slug: NarrativeCategorySlug;
  name: string;
  marketCapChange24hPct: number;
  /** 24h volume as a multiple of the trailing volume baseline (the spike ratio). */
  volumeSpikeRatio: number;
  volume24hUsd: number;
  mints: number;
  trendingSymbols: readonly string[];
  tokens: readonly TokenSpec[];
}

const SECTOR_SPECS: readonly SectorSpec[] = [
  {
    slug: "solana-ai",
    name: "Solana AI",
    marketCapChange24hPct: 9.4,
    volumeSpikeRatio: 2.74,
    volume24hUsd: 214_000_000,
    mints: 3,
    trendingSymbols: ["RENDER", "GRASS"],
    tokens: [
      {
        id: "render",
        symbol: "RENDER",
        name: "Render",
        marketCapUsd: 620_000_000,
        priceChange24hPct: 5.2,
      },
      {
        id: "grass",
        symbol: "GRASS",
        name: "Grass",
        marketCapUsd: 410_000_000,
        priceChange24hPct: 0.4,
      },
      {
        id: "swarms",
        symbol: "SWARMS",
        name: "Swarms",
        marketCapUsd: 76_000_000,
        priceChange24hPct: 18.4,
      },
      {
        id: "nos",
        symbol: "NOS",
        name: "Nosana",
        marketCapUsd: 41_000_000,
        priceChange24hPct: 12.4,
      },
      {
        id: "agent",
        symbol: "AGENT",
        name: "Agent S",
        marketCapUsd: 24_000_000,
        priceChange24hPct: 9.1,
      },
      {
        id: "aimonica",
        symbol: "AIMONICA",
        name: "Aimonica",
        marketCapUsd: 18_000_000,
        priceChange24hPct: 6.5,
      },
      {
        id: "snai",
        symbol: "SNAI",
        name: "SwarmNode",
        marketCapUsd: 9_000_000,
        priceChange24hPct: 4.2,
      },
    ],
  },
  {
    slug: "solana-depin",
    name: "Solana DePIN",
    marketCapChange24hPct: 3.2,
    volumeSpikeRatio: 1.15,
    volume24hUsd: 51_000_000,
    mints: 2,
    trendingSymbols: ["HNT"],
    tokens: [
      {
        id: "helium",
        symbol: "HNT",
        name: "Helium",
        marketCapUsd: 420_000_000,
        priceChange24hPct: 3.1,
      },
      {
        id: "iot",
        symbol: "IOT",
        name: "Helium IOT",
        marketCapUsd: 180_000_000,
        priceChange24hPct: 2.2,
      },
      {
        id: "ionet",
        symbol: "IO",
        name: "io.net",
        marketCapUsd: 88_000_000,
        priceChange24hPct: 6.4,
      },
      {
        id: "hivemapper",
        symbol: "HONEY",
        name: "Hivemapper",
        marketCapUsd: 44_000_000,
        priceChange24hPct: 2.1,
      },
      {
        id: "natix",
        symbol: "NATIX",
        name: "Natix",
        marketCapUsd: 12_000_000,
        priceChange24hPct: -1.8,
      },
      {
        id: "uprock",
        symbol: "UPROCK",
        name: "UpRock",
        marketCapUsd: 9_000_000,
        priceChange24hPct: 3.4,
      },
    ],
  },
  {
    slug: "solana-rwa",
    name: "Solana RWA",
    marketCapChange24hPct: 1.6,
    volumeSpikeRatio: 1.31,
    volume24hUsd: 72_000_000,
    mints: 2,
    trendingSymbols: [],
    tokens: [
      {
        id: "ondo",
        symbol: "ONDO",
        name: "Ondo Finance",
        marketCapUsd: 1_600_000_000,
        priceChange24hPct: 6.8,
      },
      {
        id: "parcl",
        symbol: "PRCL",
        name: "Parcl",
        marketCapUsd: 62_000_000,
        priceChange24hPct: -1.4,
      },
      {
        id: "maps",
        symbol: "MAPS",
        name: "Maps.me",
        marketCapUsd: 40_000_000,
        priceChange24hPct: -2.0,
      },
      {
        id: "solrwa",
        symbol: "SOLRWA",
        name: "Solana RWA Index",
        marketCapUsd: 18_000_000,
        priceChange24hPct: -0.6,
      },
    ],
  },
  {
    slug: "solana-gaming",
    name: "Solana Gaming",
    marketCapChange24hPct: -4.1,
    volumeSpikeRatio: 0.86,
    volume24hUsd: 15_500_000,
    mints: 2,
    trendingSymbols: [],
    tokens: [
      {
        id: "atlas",
        symbol: "ATLAS",
        name: "Star Atlas",
        marketCapUsd: 118_000_000,
        priceChange24hPct: -3.4,
      },
      {
        id: "polis",
        symbol: "POLIS",
        name: "Star Atlas POLIS",
        marketCapUsd: 101_000_000,
        priceChange24hPct: -5.1,
      },
      {
        id: "aury",
        symbol: "AURY",
        name: "Aurory",
        marketCapUsd: 64_000_000,
        priceChange24hPct: -4.2,
      },
      {
        id: "gene",
        symbol: "GENE",
        name: "Genopets",
        marketCapUsd: 21_000_000,
        priceChange24hPct: -7.5,
      },
      {
        id: "portal",
        symbol: "PORTAL",
        name: "Portals",
        marketCapUsd: 14_000_000,
        priceChange24hPct: 0.6,
      },
      {
        id: "nyan",
        symbol: "NYAN",
        name: "Nyan Heroes",
        marketCapUsd: 8_000_000,
        priceChange24hPct: -2.8,
      },
    ],
  },
  {
    slug: "solana-memes",
    name: "Solana Memes",
    marketCapChange24hPct: 2.8,
    volumeSpikeRatio: 2.4,
    volume24hUsd: 96_000_000,
    mints: 2,
    trendingSymbols: ["PENGU"],
    tokens: [
      {
        id: "bonk",
        symbol: "BONK",
        name: "Bonk",
        marketCapUsd: 780_000_000,
        priceChange24hPct: -1.2,
      },
      {
        id: "pengu",
        symbol: "PENGU",
        name: "Pudgy Penguins",
        marketCapUsd: 88_000_000,
        priceChange24hPct: 1.4,
      },
      {
        id: "popcat",
        symbol: "POPCAT",
        name: "Popcat",
        marketCapUsd: 62_000_000,
        priceChange24hPct: 0.2,
      },
      {
        id: "mew",
        symbol: "MEW",
        name: "cat in a dogs world",
        marketCapUsd: 48_000_000,
        priceChange24hPct: -3.1,
      },
      {
        id: "goat",
        symbol: "GOAT",
        name: "Goatseus Maximus",
        marketCapUsd: 33_000_000,
        priceChange24hPct: 0,
      },
      {
        id: "fartcoin",
        symbol: "FARTCOIN",
        name: "Fartcoin",
        marketCapUsd: 22_000_000,
        priceChange24hPct: -0.8,
      },
    ],
  },
];

/**
 * Five Solana narrative sectors as a fixed demo portfolio: solana-ai shows broad
 * tail rotation with on-chain confirmation, solana-memes shows a CoinGecko volume
 * spike with flat Solana transaction activity (CEX-only divergence), solana-rwa
 * shows single large-cap dominance, solana-gaming cools off, and solana-depin sits
 * in the middle.
 */
export function buildFixtureSectors(): readonly NarrativeSector[] {
  return SECTOR_SPECS.map((spec) => toSector(spec));
}

function toSector(spec: SectorSpec): NarrativeSector {
  const marketCapUsd = spec.tokens.reduce((total, token) => total + token.marketCapUsd, 0);
  const topAssets: readonly TailTokenMetric[] = spec.tokens.map((token) => ({
    id: token.id,
    symbol: token.symbol,
    name: token.name,
    marketCapUsd: token.marketCapUsd,
    volume24hUsd: round(
      marketCapUsd === 0 ? 0 : (token.marketCapUsd / marketCapUsd) * spec.volume24hUsd,
      2,
    ),
    priceChange24hPct: token.priceChange24hPct,
  }));
  return {
    slug: spec.slug,
    name: spec.name,
    marketCapUsd,
    volume24hUsd: spec.volume24hUsd,
    volumeBaseline24hUsd: round(spec.volume24hUsd / spec.volumeSpikeRatio, 2),
    marketCapChange24hPct: spec.marketCapChange24hPct,
    topAssets,
    mints: fixtureMints(spec.slug, spec.mints),
    trendingSymbols: spec.trendingSymbols,
  };
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function createFixtureCategoryMarket(): CategoryMarketPort {
  return {
    loadSectors: () => Promise.resolve(buildFixtureSectors()),
  };
}
