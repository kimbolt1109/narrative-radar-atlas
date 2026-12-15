import { describe, expect, it } from "vitest";

import { loadWebConfig } from "./config";

describe("loadWebConfig", () => {
  it("defaults to the same origin when VITE_API_BASE_URL is unset", () => {
    expect(loadWebConfig({})).toEqual({ apiBaseUrl: "" });
  });

  it("keeps only an absolute API origin", () => {
    expect(loadWebConfig({ VITE_API_BASE_URL: "http://localhost:3001/" })).toEqual({
      apiBaseUrl: "http://localhost:3001",
    });
  });

  it("accepts an absolute path for a reverse-proxied deployment", () => {
    expect(loadWebConfig({ VITE_API_BASE_URL: "/radar" })).toEqual({ apiBaseUrl: "/radar" });
  });

  it("rejects a bare host that would break relative requests", () => {
    expect(() => loadWebConfig({ VITE_API_BASE_URL: "localhost:3001" })).toThrow(
      /VITE_API_BASE_URL/,
    );
  });
});
