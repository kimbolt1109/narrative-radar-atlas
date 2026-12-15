import type { JSX } from "react";
import { useState } from "react";

import { CoinGeckoBadge } from "@/features/attribution/CoinGeckoBadge";
import {
  plainText,
  useBriefExport,
  type BriefRequestFormat,
} from "@/features/brief-publisher/useBriefExport";

export interface BriefPublisherProps {
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
}

/** One-click Markdown newsletter brief and X thread generator. */
export function BriefPublisher({ apiBaseUrl = "", fetchImpl }: BriefPublisherProps): JSX.Element {
  const controller = useBriefExport(apiBaseUrl, fetchImpl);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const text = plainText(controller.state);
  const isBusy = controller.state.status === "loading";
  const hasContent = text !== "";

  async function handleGenerate(format: BriefRequestFormat): Promise<void> {
    setCopyState("idle");
    await controller.generate(format);
  }

  async function handleCopy(): Promise<void> {
    const copied = await controller.copy();
    setCopyState(copied ? "copied" : "failed");
  }

  return (
    <section className="panel" aria-labelledby="brief-heading">
      <header className="panel__header">
        <div>
          <h2 id="brief-heading">Brief publisher</h2>
          <p className="panel__subtitle">
            Export the narrative ranking as a Markdown newsletter brief or as a numbered X thread.
          </p>
        </div>
      </header>

      <div className="actions">
        <button
          className="button"
          disabled={isBusy}
          onClick={() => void handleGenerate("markdown")}
          type="button"
        >
          Generate Markdown brief
        </button>
        <button
          className="button button--ghost"
          disabled={isBusy}
          onClick={() => void handleGenerate("thread")}
          type="button"
        >
          Generate X thread
        </button>
        <button
          className="button button--ghost"
          disabled={!hasContent}
          onClick={() => void handleCopy()}
          type="button"
        >
          Copy
        </button>
        <button
          className="button button--ghost"
          disabled={!hasContent}
          onClick={controller.download}
          type="button"
        >
          Download
        </button>
      </div>

      {isBusy ? <p className="muted">Rendering the brief from the latest scores…</p> : null}
      {controller.state.error === null ? null : (
        <p className="alert" role="alert">
          {controller.state.error}
        </p>
      )}
      {copyState === "copied" ? <p className="muted">Copied to clipboard.</p> : null}
      {copyState === "failed" ? (
        <p className="muted" role="alert">
          Clipboard access was refused by the browser.
        </p>
      ) : null}

      {hasContent ? (
        <textarea
          aria-label={
            controller.state.format === "thread" ? "Generated X thread" : "Generated brief"
          }
          className="output"
          readOnly
          rows={14}
          value={text}
        />
      ) : null}

      <footer className="panel__footer">
        <span className="muted">
          Methodology, anomaly table and timestamps are rendered server-side.
        </span>
        <CoinGeckoBadge />
      </footer>
    </section>
  );
}
