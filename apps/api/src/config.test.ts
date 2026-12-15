import { describe, expect, it } from "vitest";

import { ConfigError, loadConfig } from "./config";

describe("loadConfig", () => {
  it("defaults to fixture mode on port 3001 without a CoinGecko key", () => {
    expect(loadConfig({})).toEqual({
      port: 3001,
      logLevel: "info",
      dataMode: "fixture",
      coinGeckoApiKey: null,
      coinGeckoApiTier: "demo",
      solanaRpcUrl: "https://api.devnet.solana.com",
    });
  });

  it("reads the port, log level, tier and Solana RPC URL from the environment", () => {
    expect(
      loadConfig({
        APP_PORT: "8080",
        APP_LOG_LEVEL: "debug",
        APP_DATA_MODE: "live",
        APP_COINGECKO_API_KEY: "demo-key",
        APP_COINGECKO_API_TIER: "pro",
        APP_SOLANA_RPC_URL: "https://rpc.example.com",
      }),
    ).toEqual({
      port: 8080,
      logLevel: "debug",
      dataMode: "live",
      coinGeckoApiKey: "demo-key",
      coinGeckoApiTier: "pro",
      solanaRpcUrl: "https://rpc.example.com",
    });
  });

  it("rejects live mode without a CoinGecko API key", () => {
    expect(() => loadConfig({ APP_DATA_MODE: "live" })).toThrow(ConfigError);
    expect(() => loadConfig({ APP_DATA_MODE: "live" })).toThrow(/APP_COINGECKO_API_KEY/);
  });

  it("accepts keyless live mode on the public tier and drops any configured key", () => {
    const keyless = loadConfig({ APP_DATA_MODE: "live", APP_COINGECKO_API_TIER: "public" });
    expect(keyless.dataMode).toBe("live");
    expect(keyless.coinGeckoApiTier).toBe("public");
    expect(keyless.coinGeckoApiKey).toBeNull();

    const withKey = loadConfig({
      APP_DATA_MODE: "live",
      APP_COINGECKO_API_TIER: "public",
      APP_COINGECKO_API_KEY: "ignored-key",
    });
    expect(withKey.coinGeckoApiKey).toBeNull();
  });

  it("treats an empty CoinGecko key as missing", () => {
    expect(() => loadConfig({ APP_DATA_MODE: "live", APP_COINGECKO_API_KEY: "   " })).toThrow(
      ConfigError,
    );
  });

  it("rejects a non-numeric APP_PORT", () => {
    expect(() => loadConfig({ APP_PORT: "not-a-port" })).toThrow(/APP_PORT/);
  });

  it("rejects an out-of-range APP_PORT", () => {
    expect(() => loadConfig({ APP_PORT: "70000" })).toThrow(/APP_PORT/);
  });

  it("rejects an unknown data mode", () => {
    expect(() => loadConfig({ APP_DATA_MODE: "sandbox" })).toThrow(/APP_DATA_MODE/);
  });

  it("rejects an unknown CoinGecko API tier", () => {
    expect(() => loadConfig({ APP_COINGECKO_API_TIER: "enterprise" })).toThrow(
      /APP_COINGECKO_API_TIER/,
    );
  });

  it("rejects a non-http Solana RPC URL", () => {
    expect(() => loadConfig({ APP_SOLANA_RPC_URL: "api.devnet.solana.com" })).toThrow(
      /APP_SOLANA_RPC_URL/,
    );
  });
});
