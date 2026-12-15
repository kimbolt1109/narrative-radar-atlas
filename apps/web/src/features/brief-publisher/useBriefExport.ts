import type { SocialThreadPost } from "@narrative-radar/core";
import { useCallback, useState } from "react";

export type BriefRequestFormat = "markdown" | "thread";
export type BriefExportStatus = "idle" | "loading" | "ready" | "error";

export interface BriefExportState {
  status: BriefExportStatus;
  format: BriefRequestFormat | null;
  markdown: string | null;
  posts: readonly SocialThreadPost[];
  error: string | null;
}

export interface BriefExportController {
  state: BriefExportState;
  generate: (format: BriefRequestFormat) => Promise<void>;
  copy: () => Promise<boolean>;
  download: () => void;
}

const INITIAL_STATE: BriefExportState = {
  status: "idle",
  format: null,
  markdown: null,
  posts: [],
  error: null,
};

/** Generates the newsletter brief or X thread through the server-side API. */
export function useBriefExport(
  apiBaseUrl: string,
  fetchImpl: typeof fetch = fetch,
): BriefExportController {
  const [state, setState] = useState<BriefExportState>(INITIAL_STATE);

  const generate = useCallback(
    async (format: BriefRequestFormat) => {
      setState({ ...INITIAL_STATE, status: "loading", format });
      try {
        const response = await fetchImpl(`${apiBaseUrl}/api/v1/briefs/export`, {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({ format }),
        });
        if (!response.ok) {
          throw new Error(`brief export failed with ${response.status}`);
        }
        const exported = decodeExport((await response.json()) as unknown);
        if (exported.format !== format) {
          throw new Error(`brief export answered "${exported.format}" for "${format}"`);
        }
        setState({
          status: "ready",
          format,
          markdown: exported.markdown,
          posts: exported.posts,
          error: null,
        });
      } catch (cause: unknown) {
        setState({
          ...INITIAL_STATE,
          status: "error",
          format,
          error: cause instanceof Error ? cause.message : "unknown brief export failure",
        });
      }
    },
    [apiBaseUrl, fetchImpl],
  );

  const copy = useCallback(async () => {
    const text = plainText(state);
    if (text === "") {
      return false;
    }
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }, [state]);

  const download = useCallback(() => {
    const text = plainText(state);
    if (text === "") {
      return;
    }
    const isThread = state.format === "thread";
    const blob = new Blob([text], {
      type: isThread ? "text/plain;charset=utf-8" : "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = isThread ? "narrative-radar-thread.txt" : "narrative-radar-brief.md";
    anchor.click();
    URL.revokeObjectURL(url);
  }, [state]);

  return { state, generate, copy, download };
}

export function plainText(state: BriefExportState): string {
  if (state.markdown !== null) {
    return state.markdown;
  }
  return state.posts.map((post) => post.body).join("\n\n");
}

interface DecodedExport {
  format: BriefRequestFormat;
  markdown: string | null;
  posts: readonly SocialThreadPost[];
}

function decodeExport(value: unknown): DecodedExport {
  const record = asRecord(value, "brief export response");
  const format =
    record.format === "thread" ? "thread" : record.format === "markdown" ? "markdown" : null;
  if (format === null) {
    throw new Error('brief export response must carry format "markdown" or "thread"');
  }
  const markdown = record.markdown;
  if (markdown !== null && typeof markdown !== "string") {
    throw new Error("brief export markdown must be a string or null");
  }
  const posts = Array.isArray(record.posts) ? record.posts : [];
  return {
    format,
    markdown,
    posts: posts.map((post) => {
      const item = asRecord(post, "brief export post");
      const body = typeof item.body === "string" ? item.body : "";
      return {
        index: typeof item.index === "number" ? item.index : 0,
        body,
        characterCount: typeof item.characterCount === "number" ? item.characterCount : body.length,
      };
    }),
  };
}

function asRecord(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${field} must be an object`);
  }
  return value as Record<string, unknown>;
}
