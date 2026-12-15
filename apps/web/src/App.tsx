import type { JSX } from "react";

import { BriefPublisher } from "@/features/brief-publisher/BriefPublisher";
import { NarrativeMatrix } from "@/features/narrative-matrix/NarrativeMatrix";
import { useNarratives } from "@/features/narrative-matrix/useNarratives";

export interface AppProps {
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
}

export function App({ apiBaseUrl = "", fetchImpl }: AppProps): JSX.Element {
  const feed = useNarratives(apiBaseUrl, fetchImpl);
  const snapshot = feed.snapshot;

  return (
    <div className="shell">
      <header className="masthead">
        <p className="eyebrow">NarrativeRadar Atlas</p>
        <h1>Solana long-tail narrative breadth, velocity and on-chain confirmation</h1>
        <p className="lede">
          Tail Breadth Index, turnover velocity z-scores and Solana RPC confirmation for the five
          tracked Solana narrative sectors. CoinGecko supplies the market data; Solana RPC decides
          whether a volume spike is real on-chain demand or CEX-only divergence.
        </p>
        {snapshot === null ? null : (
          <p className="muted">Scores generated {snapshot.generatedAt}</p>
        )}
      </header>

      <NarrativeMatrix
        narratives={snapshot?.narratives ?? []}
        status={feed.status}
        error={feed.error}
        onReload={feed.reload}
        isOnChainConfirmationAvailable={snapshot?.onChainConfirmationAvailable ?? true}
        onChainConfirmationNote={snapshot?.onChainConfirmationNote ?? null}
      />

      <BriefPublisher apiBaseUrl={apiBaseUrl} fetchImpl={fetchImpl} />
    </div>
  );
}
