import { COINGECKO_ATTRIBUTION, COINGECKO_ATTRIBUTION_URL } from "@narrative-radar/core";
import { Router } from "express";

export interface HealthRouterOptions {
  dataMode: string;
  startedAt: Date;
  now?: () => Date;
}

/** Liveness probe: the process answers, and which data mode it is wired to. */
export function createHealthRouter(options: HealthRouterOptions): Router {
  const clock = options.now ?? (() => new Date());
  const router = Router();
  router.get("/", (_request, response) => {
    const uptimeSeconds = Math.max(
      0,
      Math.round((clock().getTime() - options.startedAt.getTime()) / 1_000),
    );
    response.json({
      status: "ok",
      dataMode: options.dataMode,
      uptimeSeconds,
      attribution: COINGECKO_ATTRIBUTION,
      attributionUrl: COINGECKO_ATTRIBUTION_URL,
    });
  });
  return router;
}
