import { describe, expect, it } from "vitest";

import { decodeSnapshot } from "./useNarratives";

function payload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    generatedAt: "2026-12-04T12:00:00.000Z",
    attribution: "Data by CoinGecko",
    attributionUrl: "https://www.coingecko.com",
    onChainConfirmationAvailable: true,
    onChainConfirmationNote: null,
    narratives: [],
    ...overrides,
  };
}

describe("decodeSnapshot", () => {
  it("carries the on-chain availability flag and note from the API", () => {
    const available = decodeSnapshot(payload());
    expect(available.onChainConfirmationAvailable).toBe(true);
    expect(available.onChainConfirmationNote).toBeNull();

    const unavailable = decodeSnapshot(
      payload({
        onChainConfirmationAvailable: false,
        onChainConfirmationNote: "On-chain confirmation is unavailable: no signatures.",
      }),
    );
    expect(unavailable.onChainConfirmationAvailable).toBe(false);
    expect(unavailable.onChainConfirmationNote).toBe(
      "On-chain confirmation is unavailable: no signatures.",
    );
  });

  it("rejects a response that omits the availability flag", () => {
    const { onChainConfirmationAvailable: _omitted, ...withoutFlag } = payload();

    expect(() => decodeSnapshot(withoutFlag)).toThrow("onChainConfirmationAvailable");
  });
});
