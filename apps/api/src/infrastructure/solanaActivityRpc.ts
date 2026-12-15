import { Connection, PublicKey } from "@solana/web3.js";
import type { OnChainActivitySample } from "@narrative-radar/core";

import type { SolanaActivityPort } from "@/domain/radarService";

import { UpstreamError } from "@/lib/errors";

export interface SolanaActivityRpcOptions {
  rpcUrl: string;
  /** Width of the current transaction window, in seconds (default 3600). */
  windowSeconds?: number;
  /** How many recent signatures `getSignaturesForAddress` returns per mint (max 1000). */
  signatureLimit?: number;
  /** Injected for tests; a plain `Connection` is created otherwise. */
  connection?: Connection;
  now?: () => Date;
}

const DEFAULT_WINDOW_SECONDS = 3_600;
const DEFAULT_SIGNATURE_LIMIT = 1_000;

/**
 * Samples Solana transaction velocity per SPL mint with
 * `getSignaturesForAddress`: signatures inside the current window count as
 * current activity, signatures inside the previous window as the baseline.
 *
 * This is a bounded snapshot, not an exhaustive history scan. When a mint
 * produces more signatures than `signatureLimit`, both windows are truncated by
 * the same page, so the ratio stays meaningful even though absolute counts are
 * floors.
 */
export class SolanaActivityRpc implements SolanaActivityPort {
  private readonly connection: Connection;
  private readonly windowSeconds: number;
  private readonly signatureLimit: number;
  private readonly clock: () => Date;

  constructor(options: SolanaActivityRpcOptions) {
    this.connection = options.connection ?? new Connection(options.rpcUrl, "confirmed");
    this.windowSeconds = options.windowSeconds ?? DEFAULT_WINDOW_SECONDS;
    this.signatureLimit = Math.min(options.signatureLimit ?? DEFAULT_SIGNATURE_LIMIT, 1_000);
    this.clock = options.now ?? (() => new Date());
  }

  async loadActivity(mints: readonly string[]): Promise<readonly OnChainActivitySample[]> {
    // One mint at a time: public RPC endpoints rate-limit bursts of getSignaturesForAddress.
    const collected: OnChainActivitySample[] = [];
    for (const mint of mints) {
      collected.push(await this.sampleMint(mint));
    }
    return collected;
  }

  private async sampleMint(mint: string): Promise<OnChainActivitySample> {
    let address: PublicKey;
    try {
      address = new PublicKey(mint);
    } catch (error) {
      throw new UpstreamError(`"${mint}" is not a valid SPL mint address`, { cause: error });
    }
    const now = this.clock();
    const nowSeconds = Math.floor(now.getTime() / 1_000);
    const currentBoundary = nowSeconds - this.windowSeconds;
    const baselineBoundary = currentBoundary - this.windowSeconds;
    try {
      const signatures = await this.connection.getSignaturesForAddress(address, {
        limit: this.signatureLimit,
      });
      let signatureCount = 0;
      let baselineSignatureCount = 0;
      for (const signature of signatures) {
        const blockTime = signature.blockTime;
        if (typeof blockTime !== "number") {
          continue;
        }
        if (blockTime >= currentBoundary) {
          signatureCount += 1;
        } else if (blockTime >= baselineBoundary) {
          baselineSignatureCount += 1;
        }
      }
      return {
        mint,
        signatureCount,
        baselineSignatureCount,
        windowSeconds: this.windowSeconds,
        sampledAt: now.toISOString(),
      };
    } catch (error) {
      throw new UpstreamError(`Solana RPC sampling failed for mint ${mint}`, { cause: error });
    }
  }
}
