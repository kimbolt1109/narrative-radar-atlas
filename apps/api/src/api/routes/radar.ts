import { Router } from "express";

import {
  isBriefFormat,
  isConfirmationFilter,
  type BriefFormat,
  type RadarService,
} from "@/domain/radarService";

import { ValidationError } from "@/lib/errors";

const DEFAULT_BRIEF_FORMAT: BriefFormat = "markdown";

/**
 * Narrative radar surface: ranked sector velocity scores, a single sector lookup,
 * and the Markdown / X-thread brief export. Every body carries the CoinGecko
 * attribution because every number originates in CoinGecko data.
 */
export function createRadarRouter(service: RadarService): Router {
  const router = Router();

  router.get("/narratives", async (request, response) => {
    const rawFilter = request.query.confirmation;
    const filter = rawFilter === undefined ? "ALL" : readStringQuery(rawFilter);
    if (filter === null || !isConfirmationFilter(filter)) {
      throw new ValidationError(
        'confirmation must be one of "ALL", "ONCHAIN_CONFIRMED", "MIXED", "CEX_ONLY_DIVERGENCE"',
      );
    }
    response.json(await service.listNarratives(filter));
  });

  router.get("/narratives/:slug", async (request, response) => {
    response.json(await service.getNarrative(request.params.slug));
  });

  router.post("/briefs/export", async (request, response) => {
    const body = readBody(request.body);
    const format = body.format ?? DEFAULT_BRIEF_FORMAT;
    if (!isBriefFormat(format)) {
      throw new ValidationError('format must be "markdown" or "thread"');
    }
    const topN = body.topN;
    if (topN !== undefined && (typeof topN !== "number" || !Number.isFinite(topN))) {
      throw new ValidationError("topN must be a finite number when provided");
    }
    response.json(await service.exportBrief({ format, topN }));
  });

  return router;
}

function readStringQuery(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function readBody(value: unknown): { format?: unknown; topN?: unknown } {
  return typeof value === "object" && value !== null
    ? (value as { format?: unknown; topN?: unknown })
    : {};
}
