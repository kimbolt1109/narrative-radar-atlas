import { useCallback, useEffect, useState } from "react";

import type { ConfirmationStatus, SectorVelocityScore } from "@narrative-radar/core";

export type NarrativeLoadStatus = "idle" | "loading" | "ready" | "error";

export interface NarrativeSnapshot {
  generatedAt: string;
  attribution: string;
  attributionUrl: string;
  /** False when no Solana signatures were sampled: every sector reads MIXED (no evidence). */
  onChainConfirmationAvailable: boolean;
  onChainConfirmationNote: string | null;
  narratives: readonly SectorVelocityScore[];
}

export interface NarrativeFeed {
  status: NarrativeLoadStatus;
  snapshot: NarrativeSnapshot | null;
  error: string | null;
  reload: () => void;
}

const CONFIRMATIONS: readonly ConfirmationStatus[] = [
  "ONCHAIN_CONFIRMED",
  "MIXED",
  "CEX_ONLY_DIVERGENCE",
];

/** Loads the ranked narrative matrix from the API; state stays explicit. */
export function useNarratives(apiBaseUrl: string, fetchImpl: typeof fetch = fetch): NarrativeFeed {
  const [status, setStatus] = useState<NarrativeLoadStatus>("idle");
  const [snapshot, setSnapshot] = useState<NarrativeSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setError(null);
    fetchImpl(`${apiBaseUrl}/api/v1/narratives`, {
      headers: { accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`narratives request failed with ${response.status}`);
        }
        return decodeSnapshot((await response.json()) as unknown);
      })
      .then((decoded) => {
        if (controller.signal.aborted) {
          return;
        }
        setSnapshot(decoded);
        setStatus("ready");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setError(cause instanceof Error ? cause.message : "unknown narrative load failure");
        setStatus("error");
      });
    return () => controller.abort();
  }, [apiBaseUrl, fetchImpl, reloadToken]);

  const reload = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  return { status, snapshot, error, reload };
}

export function decodeSnapshot(value: unknown): NarrativeSnapshot {
  const record = asRecord(value, "narratives response");
  return {
    generatedAt: asString(record.generatedAt, "generatedAt"),
    attribution: asString(record.attribution, "attribution"),
    attributionUrl: asString(record.attributionUrl, "attributionUrl"),
    onChainConfirmationAvailable: asBoolean(
      record.onChainConfirmationAvailable,
      "onChainConfirmationAvailable",
    ),
    onChainConfirmationNote: asNullableString(
      record.onChainConfirmationNote,
      "onChainConfirmationNote",
    ),
    narratives: asArray(record.narratives, "narratives").map(decodeScore),
  };
}

function decodeScore(value: unknown): SectorVelocityScore {
  const record = asRecord(value, "narrative");
  return {
    slug: asSlug(asString(record.slug, "slug")),
    name: asString(record.name, "name"),
    marketCapUsd: asNumber(record.marketCapUsd, "marketCapUsd"),
    volume24hUsd: asNumber(record.volume24hUsd, "volume24hUsd"),
    tailBreadthIndex: asNumber(record.tailBreadthIndex, "tailBreadthIndex"),
    turnoverVelocityZScore: asNumber(record.turnoverVelocityZScore, "turnoverVelocityZScore"),
    volumeSpikeRatio: asNumber(record.volumeSpikeRatio, "volumeSpikeRatio"),
    onChainDeltaRatio: asNumber(record.onChainDeltaRatio, "onChainDeltaRatio"),
    confirmation: asConfirmation(record.confirmation),
    momentumScore: asNumber(record.momentumScore, "momentumScore"),
    advancingTailTokens: asNumber(record.advancingTailTokens, "advancingTailTokens"),
    tailTokenCount: asNumber(record.tailTokenCount, "tailTokenCount"),
    trendingSymbols: asArray(record.trendingSymbols, "trendingSymbols").map((symbol) =>
      asString(symbol, "trendingSymbols[]"),
    ),
    computedAt: asString(record.computedAt, "computedAt"),
  };
}

const SLUGS: readonly SectorVelocityScore["slug"][] = [
  "solana-depin",
  "solana-ai",
  "solana-rwa",
  "solana-gaming",
  "solana-memes",
];

function asSlug(value: string): SectorVelocityScore["slug"] {
  const match = SLUGS.find((slug) => slug === value);
  if (match === undefined) {
    throw new Error(`narrative.slug must be a tracked Solana narrative, got "${value}"`);
  }
  return match;
}

function asConfirmation(value: unknown): ConfirmationStatus {
  const candidate = asString(value, "confirmation");
  const match = CONFIRMATIONS.find((status) => status === candidate);
  if (match === undefined) {
    throw new Error(`narrative.confirmation must be a known status, got "${candidate}"`);
  }
  return match;
}

function asRecord(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${field} must be an object`);
  }
  return value as Record<string, unknown>;
}

function asArray(value: unknown, field: string): readonly unknown[] {
  if (!Array.isArray(value)) {
    throw new Error(`${field} must be an array`);
  }
  return value as readonly unknown[];
}

function asString(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new Error(`${field} must be a string`);
  }
  return value;
}

function asBoolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${field} must be a boolean`);
  }
  return value;
}

function asNullableString(value: unknown, field: string): string | null {
  return value === null ? null : asString(value, field);
}

function asNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${field} must be a finite number`);
  }
  return value;
}
