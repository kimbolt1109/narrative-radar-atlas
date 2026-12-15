import type { Connection } from "@solana/web3.js";
import { describe, expect, it, vi } from "vitest";

import { UpstreamError } from "@/lib/errors";

import { SolanaActivityRpc } from "./solanaActivityRpc";

const WSOL_MINT = "So11111111111111111111111111111111111111112";
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const NOW = new Date("2026-12-04T12:00:00.000Z");
const NOW_SECONDS = Math.floor(NOW.getTime() / 1_000);
const WINDOW_SECONDS = 3_600;

interface SignatureStub {
  signature: string;
  blockTime: number | null;
}

function signatureAt(secondsAgo: number): SignatureStub {
  return { signature: `sig-${secondsAgo}`, blockTime: NOW_SECONDS - secondsAgo };
}

function fakeConnection(
  respond: (address: string, limit: number | undefined) => Promise<SignatureStub[]>,
) {
  const getSignaturesForAddress = vi.fn(
    (address: { toBase58(): string }, options?: { limit?: number }) =>
      respond(address.toBase58(), options?.limit),
  );
  return {
    getSignaturesForAddress,
    connection: { getSignaturesForAddress } as unknown as Connection,
  };
}

describe("SolanaActivityRpc", () => {
  it("counts signatures in the current and previous window from getSignaturesForAddress", async () => {
    const { connection, getSignaturesForAddress } = fakeConnection(() =>
      Promise.resolve([
        signatureAt(10),
        signatureAt(WINDOW_SECONDS - 1),
        signatureAt(WINDOW_SECONDS),
        signatureAt(WINDOW_SECONDS + 1),
        signatureAt(2 * WINDOW_SECONDS),
        signatureAt(2 * WINDOW_SECONDS + 1),
        { signature: "sig-unconfirmed", blockTime: null },
      ]),
    );
    const sampler = new SolanaActivityRpc({
      rpcUrl: "https://rpc.example.com",
      connection,
      now: () => NOW,
    });

    const [sample] = await sampler.loadActivity([WSOL_MINT]);

    expect(sample).toEqual({
      mint: WSOL_MINT,
      signatureCount: 3,
      baselineSignatureCount: 2,
      windowSeconds: WINDOW_SECONDS,
      sampledAt: NOW.toISOString(),
    });
    expect(getSignaturesForAddress).toHaveBeenCalledTimes(1);
  });

  it("samples every requested mint and caps the signature page at 1000", async () => {
    const seen: { address: string; limit: number | undefined }[] = [];
    const { connection } = fakeConnection((address, limit) => {
      seen.push({ address, limit });
      return Promise.resolve(address === WSOL_MINT ? [signatureAt(5)] : []);
    });
    const sampler = new SolanaActivityRpc({
      rpcUrl: "https://rpc.example.com",
      connection,
      signatureLimit: 50_000,
      now: () => NOW,
    });

    const samples = await sampler.loadActivity([WSOL_MINT, USDC_MINT]);

    expect(samples.map((sample) => sample.mint)).toEqual([WSOL_MINT, USDC_MINT]);
    expect(samples.map((sample) => sample.signatureCount)).toEqual([1, 0]);
    expect(seen.map((call) => call.limit)).toEqual([1_000, 1_000]);
  });

  it("samples mints one at a time so a public RPC never sees a burst", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const { connection } = fakeConnection(async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await Promise.resolve();
      inFlight -= 1;
      return [];
    });
    const sampler = new SolanaActivityRpc({
      rpcUrl: "https://rpc.example.com",
      connection,
      now: () => NOW,
    });

    await sampler.loadActivity([WSOL_MINT, USDC_MINT, WSOL_MINT]);

    expect(maxInFlight).toBe(1);
  });

  it("rejects a mint that is not a valid Solana address without calling the RPC", async () => {
    const { connection, getSignaturesForAddress } = fakeConnection(() => Promise.resolve([]));
    const sampler = new SolanaActivityRpc({
      rpcUrl: "https://rpc.example.com",
      connection,
      now: () => NOW,
    });

    await expect(sampler.loadActivity(["not-a-mint"])).rejects.toBeInstanceOf(UpstreamError);
    expect(getSignaturesForAddress).not.toHaveBeenCalled();
  });

  it("wraps an RPC failure in an upstream error that keeps the cause", async () => {
    const failure = new Error("429 Too Many Requests");
    const { connection } = fakeConnection(() => Promise.reject(failure));
    const sampler = new SolanaActivityRpc({
      rpcUrl: "https://rpc.example.com",
      connection,
      now: () => NOW,
    });

    const error: unknown = await sampler.loadActivity([WSOL_MINT]).catch((cause: unknown) => cause);

    expect(error).toBeInstanceOf(UpstreamError);
    expect((error as UpstreamError).message).toContain(WSOL_MINT);
    expect((error as UpstreamError).cause).toBe(failure);
  });
});
