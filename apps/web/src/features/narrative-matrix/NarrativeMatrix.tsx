import type { ConfirmationStatus, SectorVelocityScore } from "@narrative-radar/core";
import type { JSX } from "react";
import { useMemo, useState } from "react";

import { CoinGeckoBadge } from "@/features/attribution/CoinGeckoBadge";
import type { NarrativeLoadStatus } from "@/features/narrative-matrix/useNarratives";

export type ConfirmationFilterOption = "ALL" | ConfirmationStatus;
type SortKey = "momentum" | "tailBreadth" | "velocity" | "name";

export interface NarrativeMatrixProps {
  narratives: readonly SectorVelocityScore[];
  status?: NarrativeLoadStatus;
  error?: string | null;
  onReload?: () => void;
  /** False when no Solana signatures were sampled; defaults to true (evidence present). */
  isOnChainConfirmationAvailable?: boolean;
  onChainConfirmationNote?: string | null;
}

const ONCHAIN_UNAVAILABLE_FALLBACK =
  "On-chain confirmation is unavailable: no Solana signatures were sampled, so every sector reads MIXED (no evidence) and no CEX-only divergence can be shown.";

const FILTERS: readonly { value: ConfirmationFilterOption; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "ONCHAIN_CONFIRMED", label: "On-chain confirmed" },
  { value: "CEX_ONLY_DIVERGENCE", label: "CEX-only divergence" },
];

const SORT_COLUMNS: readonly { key: SortKey; label: string }[] = [
  { key: "name", label: "Narrative" },
  { key: "tailBreadth", label: "Tail breadth" },
  { key: "velocity", label: "Turnover z" },
  { key: "momentum", label: "Momentum" },
];

const SCATTER_WIDTH = 640;
const SCATTER_HEIGHT = 280;
const SCATTER_PADDING = 34;
const VELOCITY_CLAMP = 3;

export function NarrativeMatrix({
  narratives,
  status = "ready",
  error = null,
  onReload,
  isOnChainConfirmationAvailable = true,
  onChainConfirmationNote = null,
}: NarrativeMatrixProps): JSX.Element {
  const [filter, setFilter] = useState<ConfirmationFilterOption>("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("momentum");
  const [isDescending, setIsDescending] = useState(true);

  const visible = useMemo(() => {
    const filtered =
      filter === "ALL"
        ? narratives
        : narratives.filter((narrative) => narrative.confirmation === filter);
    return [...filtered].sort((left, right) => {
      const order = compare(left, right, sortKey);
      return isDescending ? -order : order;
    });
  }, [narratives, filter, sortKey, isDescending]);

  function toggleSort(next: SortKey): void {
    if (next === sortKey) {
      setIsDescending((descending) => !descending);
      return;
    }
    setSortKey(next);
    setIsDescending(next !== "name");
  }

  return (
    <section className="panel" aria-labelledby="matrix-heading">
      <header className="panel__header">
        <div>
          <h2 id="matrix-heading">Narrative matrix</h2>
          <p className="panel__subtitle">
            Tail breadth versus turnover velocity across the tracked Solana narratives. Volume
            spikes without Solana transaction activity are CEX-only divergence.
          </p>
        </div>
        <CoinGeckoBadge />
      </header>

      <div className="filters" role="group" aria-label="Confirmation filter">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            aria-pressed={filter === option.value}
            className={filter === option.value ? "pill pill--active" : "pill"}
            onClick={() => setFilter(option.value)}
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>

      {error !== null ? (
        <div className="alert" role="alert">
          <span>{error}</span>
          {onReload === undefined ? null : (
            <button className="pill" onClick={onReload} type="button">
              Retry
            </button>
          )}
        </div>
      ) : null}

      {isOnChainConfirmationAvailable ? null : (
        <div className="notice" data-testid="onchain-unavailable" role="status">
          <strong>On-chain confirmation unavailable.</strong>{" "}
          <span>{onChainConfirmationNote ?? ONCHAIN_UNAVAILABLE_FALLBACK}</span>
        </div>
      )}

      {status === "loading" ? <p className="muted">Loading narrative scores…</p> : null}

      <svg
        aria-label="Tail breadth versus turnover velocity"
        className="scatter"
        role="img"
        viewBox={`0 0 ${SCATTER_WIDTH} ${SCATTER_HEIGHT}`}
      >
        <line
          x1={SCATTER_PADDING}
          x2={SCATTER_WIDTH - SCATTER_PADDING}
          y1={SCATTER_HEIGHT - SCATTER_PADDING}
          y2={SCATTER_HEIGHT - SCATTER_PADDING}
          className="scatter__axis"
        />
        <line
          x1={SCATTER_PADDING}
          x2={SCATTER_PADDING}
          y1={SCATTER_PADDING}
          y2={SCATTER_HEIGHT - SCATTER_PADDING}
          className="scatter__axis"
        />
        <text
          x={SCATTER_WIDTH / 2}
          y={SCATTER_HEIGHT - 6}
          textAnchor="middle"
          className="scatter__label"
        >
          Tail Breadth Index
        </text>
        <text x={12} y={SCATTER_PADDING - 16} className="scatter__label">
          Turnover velocity z
        </text>
        {visible.map((narrative) => (
          <g key={narrative.slug}>
            <circle
              className={`scatter__point scatter__point--${tone(narrative.confirmation)}`}
              cx={plotX(narrative.tailBreadthIndex)}
              cy={plotY(narrative.turnoverVelocityZScore)}
              data-testid={`scatter-point-${narrative.slug}`}
              r={7}
            >
              <title>{`${narrative.name}: TBI ${narrative.tailBreadthIndex.toFixed(2)}, z ${narrative.turnoverVelocityZScore.toFixed(2)}`}</title>
            </circle>
            <text
              className="scatter__point-label"
              data-testid={`scatter-label-${narrative.slug}`}
              x={plotX(narrative.tailBreadthIndex) + 11}
              y={plotY(narrative.turnoverVelocityZScore) + 4}
            >
              {shortSectorName(narrative.name)}
            </text>
          </g>
        ))}
      </svg>

      <table className="matrix">
        <thead>
          <tr>
            {SORT_COLUMNS.map((column) => (
              <th key={column.key} scope="col">
                <button
                  className="sort"
                  onClick={() => toggleSort(column.key)}
                  type="button"
                  aria-label={`Sort by ${column.label}`}
                >
                  {column.label}
                  {sortKey === column.key ? (isDescending ? " ↓" : " ↑") : ""}
                </button>
              </th>
            ))}
            <th scope="col">Confirmation</th>
            <th scope="col">Tail</th>
          </tr>
        </thead>
        <tbody>
          {visible.length === 0 ? (
            <tr>
              <td className="muted" colSpan={6}>
                No narrative matches this filter.
              </td>
            </tr>
          ) : (
            visible.map((narrative) => (
              <tr key={narrative.slug} data-testid={`narrative-row-${narrative.slug}`}>
                <td>
                  <span className="slug">{narrative.slug}</span>
                  <span className="name">{narrative.name}</span>
                </td>
                <td>{narrative.tailBreadthIndex.toFixed(2)}</td>
                <td>{narrative.turnoverVelocityZScore.toFixed(2)}</td>
                <td className="momentum">{narrative.momentumScore.toFixed(1)}</td>
                <td>
                  <span className={`badge badge--${tone(narrative.confirmation)}`}>
                    {narrative.confirmation}
                  </span>
                  {narrative.confirmation === "CEX_ONLY_DIVERGENCE" ? (
                    <span className="badge badge--divergence" data-testid="divergence-badge">
                      volume without on-chain tx
                    </span>
                  ) : null}
                </td>
                <td>
                  {narrative.advancingTailTokens}/{narrative.tailTokenCount}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  );
}

function compare(left: SectorVelocityScore, right: SectorVelocityScore, key: SortKey): number {
  switch (key) {
    case "name":
      return left.name.localeCompare(right.name);
    case "tailBreadth":
      return left.tailBreadthIndex - right.tailBreadthIndex;
    case "velocity":
      return left.turnoverVelocityZScore - right.turnoverVelocityZScore;
    case "momentum":
      return left.momentumScore - right.momentumScore;
  }
}

/** "Solana Memes" -> "Memes": the chart sits under a Solana-only heading. */
function shortSectorName(name: string): string {
  return name.replace(/^Solana\s+/, "");
}

function tone(confirmation: ConfirmationStatus): string {
  switch (confirmation) {
    case "ONCHAIN_CONFIRMED":
      return "confirmed";
    case "CEX_ONLY_DIVERGENCE":
      return "divergence";
    case "MIXED":
      return "mixed";
  }
}

function plotX(tailBreadthIndex: number): number {
  const clamped = Math.min(1, Math.max(0, tailBreadthIndex));
  return SCATTER_PADDING + clamped * (SCATTER_WIDTH - 2 * SCATTER_PADDING);
}

function plotY(zScore: number): number {
  const clamped = Math.min(VELOCITY_CLAMP, Math.max(-VELOCITY_CLAMP, zScore));
  const normalized = (clamped + VELOCITY_CLAMP) / (2 * VELOCITY_CLAMP);
  return SCATTER_HEIGHT - SCATTER_PADDING - normalized * (SCATTER_HEIGHT - 2 * SCATTER_PADDING);
}
