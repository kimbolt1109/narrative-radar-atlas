export interface WebEnv {
  readonly VITE_API_BASE_URL?: string;
}

export interface WebConfig {
  /** Origin of the @narrative-radar/api server; empty means same origin. */
  apiBaseUrl: string;
}

const DEFAULT_API_BASE_URL = "";

/**
 * Reads the only variable the browser bundle may know about. No API keys or
 * secrets reach the client: CoinGecko and Solana calls stay server-side.
 */
export function loadWebConfig(env: WebEnv = readViteEnv()): WebConfig {
  const raw = (env.VITE_API_BASE_URL ?? "").trim();
  if (raw === "") {
    return { apiBaseUrl: DEFAULT_API_BASE_URL };
  }
  if (!raw.startsWith("http://") && !raw.startsWith("https://") && !raw.startsWith("/")) {
    throw new Error(`VITE_API_BASE_URL must be an http(s) URL or an absolute path, got "${raw}"`);
  }
  return { apiBaseUrl: raw.replace(/\/+$/u, "") };
}

/** Narrows the Vite env object to the one variable the app is allowed to read. */
function readViteEnv(): WebEnv {
  const value: unknown = import.meta.env.VITE_API_BASE_URL;
  return typeof value === "string" ? { VITE_API_BASE_URL: value } : {};
}
