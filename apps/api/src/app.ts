import express, { type Express, type NextFunction, type Request, type Response } from "express";

import { createHealthRouter } from "@/api/routes/health";
import { createRadarRouter } from "@/api/routes/radar";
import {
  RadarService,
  type CategoryMarketPort,
  type SolanaActivityPort,
} from "@/domain/radarService";
import { CoinGeckoCategories } from "@/infrastructure/coingeckoCategories";
import { createFixtureCategoryMarket } from "@/infrastructure/fixtureCategories";
import { createFixtureSolanaActivity } from "@/infrastructure/fixtureSolanaActivity";
import { SolanaActivityRpc } from "@/infrastructure/solanaActivityRpc";
import { AppError, ConfigError } from "@/lib/errors";
import { createLogger, type Logger } from "@/lib/logger";

import { type Config, loadConfig } from "./config";

export interface AppOverrides {
  marketPort?: CategoryMarketPort;
  activityPort?: SolanaActivityPort;
  now?: () => Date;
  log?: Logger;
}

/**
 * HTTP app factory: the composition root for the API surface. Fixture mode uses
 * the fixed demo portfolio, live mode wires CoinGecko v3 plus Solana RPC.
 */
export function createApp(config: Config = loadConfig(), overrides: AppOverrides = {}): Express {
  const log = overrides.log ?? createLogger(config.logLevel);
  const clock = overrides.now ?? (() => new Date());
  const marketPort = overrides.marketPort ?? buildMarketPort(config, log);
  const activityPort = overrides.activityPort ?? buildActivityPort(config);
  const service = new RadarService({ marketPort, activityPort, now: clock, log });

  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "64kb" }));
  app.use(
    "/health",
    createHealthRouter({ dataMode: config.dataMode, startedAt: clock(), now: clock }),
  );
  app.use("/api/v1", createRadarRouter(service));
  app.use((_request: Request, response: Response) => {
    response.status(404).json({ error: { code: "NOT_FOUND", message: "route not found" } });
  });
  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (error instanceof AppError) {
      response
        .status(error.statusCode)
        .json({ error: { code: error.code, message: error.message } });
      return;
    }
    log.error("unhandled request failure", {
      message: error instanceof Error ? error.message : String(error),
    });
    response
      .status(500)
      .json({ error: { code: "INTERNAL_ERROR", message: "internal server error" } });
  });
  return app;
}

function buildMarketPort(config: Config, log: Logger): CategoryMarketPort {
  if (config.dataMode === "fixture") {
    return createFixtureCategoryMarket();
  }
  if (config.coinGeckoApiTier !== "public" && config.coinGeckoApiKey === null) {
    throw new ConfigError("APP_COINGECKO_API_KEY is required when APP_DATA_MODE=live");
  }
  return new CoinGeckoCategories({
    apiKey: config.coinGeckoApiKey,
    tier: config.coinGeckoApiTier,
    solanaOnly: true,
    log,
  });
}

function buildActivityPort(config: Config): SolanaActivityPort {
  if (config.dataMode === "fixture") {
    return createFixtureSolanaActivity();
  }
  return new SolanaActivityRpc({ rpcUrl: config.solanaRpcUrl });
}
