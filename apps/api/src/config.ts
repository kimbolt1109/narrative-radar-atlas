import { ConfigError } from "@/lib/errors";
import { type LogLevel, isLogLevel } from "@/lib/logger";

export { ConfigError };

export type DataMode = "fixture" | "live";
/** `public` is the keyless api.coingecko.com host (rate limited, no key header). */
export type CoinGeckoApiTier = "public" | "demo" | "pro";

export interface Config {
  port: number;
  logLevel: LogLevel;
  dataMode: DataMode;
  /** Present only when running live; fixture mode never needs a CoinGecko credential. */
  coinGeckoApiKey: string | null;
  coinGeckoApiTier: CoinGeckoApiTier;
  solanaRpcUrl: string;
}

const DEFAULT_PORT = 3001;
const DEFAULT_LOG_LEVEL: LogLevel = "info";
const DEFAULT_DATA_MODE: DataMode = "fixture";
const DEFAULT_COINGECKO_API_TIER: CoinGeckoApiTier = "demo";
const DEFAULT_SOLANA_RPC_URL = "https://api.devnet.solana.com";

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const rawPort = readEnv(env, "APP_PORT") ?? String(DEFAULT_PORT);
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new ConfigError(`APP_PORT must be an integer between 0 and 65535, got "${rawPort}"`);
  }

  const rawLogLevel = readEnv(env, "APP_LOG_LEVEL") ?? DEFAULT_LOG_LEVEL;
  if (!isLogLevel(rawLogLevel)) {
    throw new ConfigError(
      `APP_LOG_LEVEL must be one of debug, info, warn, error, got "${rawLogLevel}"`,
    );
  }

  const rawDataMode = readEnv(env, "APP_DATA_MODE") ?? DEFAULT_DATA_MODE;
  if (rawDataMode !== "fixture" && rawDataMode !== "live") {
    throw new ConfigError(`APP_DATA_MODE must be "fixture" or "live", got "${rawDataMode}"`);
  }

  const rawTier = readEnv(env, "APP_COINGECKO_API_TIER") ?? DEFAULT_COINGECKO_API_TIER;
  if (rawTier !== "public" && rawTier !== "demo" && rawTier !== "pro") {
    throw new ConfigError(
      `APP_COINGECKO_API_TIER must be "public", "demo" or "pro", got "${rawTier}"`,
    );
  }

  // The keyless public host never receives a key, even when one is set.
  const coinGeckoApiKey =
    rawTier === "public" ? null : (readEnv(env, "APP_COINGECKO_API_KEY") ?? null);
  if (rawDataMode === "live" && rawTier !== "public" && coinGeckoApiKey === null) {
    throw new ConfigError(
      "APP_COINGECKO_API_KEY is required when APP_DATA_MODE=live with APP_COINGECKO_API_TIER=demo or pro; " +
        'use APP_COINGECKO_API_TIER="public" for the keyless rate-limited host',
    );
  }

  const solanaRpcUrl = readEnv(env, "APP_SOLANA_RPC_URL") ?? DEFAULT_SOLANA_RPC_URL;
  if (!isHttpUrl(solanaRpcUrl)) {
    throw new ConfigError(`APP_SOLANA_RPC_URL must be an http(s) URL, got "${solanaRpcUrl}"`);
  }

  return {
    port,
    logLevel: rawLogLevel,
    dataMode: rawDataMode,
    coinGeckoApiKey,
    coinGeckoApiTier: rawTier,
    solanaRpcUrl,
  };
}

function readEnv(env: NodeJS.ProcessEnv, name: string): string | null {
  const value = env[name]?.trim();
  return value === undefined || value === "" ? null : value;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
