// @vitest-environment node
import { describe, expect, it } from "vitest";

import { resolveApiOrigin } from "./vite.config";

describe("resolveApiOrigin", () => {
  it("defaults to port 3001 when APP_PORT is unset or blank", () => {
    expect(resolveApiOrigin({})).toBe("http://127.0.0.1:3001");
    expect(resolveApiOrigin({ APP_PORT: "" })).toBe("http://127.0.0.1:3001");
    expect(resolveApiOrigin({ APP_PORT: "  " })).toBe("http://127.0.0.1:3001");
  });

  it("honours a non-default APP_PORT (trimmed) like the API server does", () => {
    expect(resolveApiOrigin({ APP_PORT: "4781" })).toBe("http://127.0.0.1:4781");
    expect(resolveApiOrigin({ APP_PORT: " 4781 " })).toBe("http://127.0.0.1:4781");
  });

  it("rejects ports that cannot be a proxy target", () => {
    for (const bad of ["0", "-1", "65536", "1.5", "abc"]) {
      expect(() => resolveApiOrigin({ APP_PORT: bad }), bad).toThrow(/APP_PORT/);
    }
  });
});
