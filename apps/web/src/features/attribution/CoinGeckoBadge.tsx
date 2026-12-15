import type { JSX } from "react";

/**
 * Mirrors the attribution constants `@narrative-radar/core` publishes, so the
 * browser bundle never has to load the CommonJS package at runtime. The API
 * integration test asserts both sides say exactly this.
 */
export const COINGECKO_ATTRIBUTION = "Data by CoinGecko";
export const COINGECKO_ATTRIBUTION_URL = "https://www.coingecko.com";

export interface CoinGeckoBadgeProps {
  href?: string;
  label?: string;
  className?: string;
}

/**
 * Mandatory attribution badge: every rendered score derives from CoinGecko data,
 * so the badge must stay visible wherever numbers are displayed.
 */
export function CoinGeckoBadge({
  href = COINGECKO_ATTRIBUTION_URL,
  label = COINGECKO_ATTRIBUTION,
  className,
}: CoinGeckoBadgeProps): JSX.Element {
  return (
    <a
      className={className === undefined ? "cg-badge" : `cg-badge ${className}`}
      data-testid="coingecko-badge"
      href={href}
      rel="noreferrer noopener"
      target="_blank"
    >
      {label}
    </a>
  );
}
