import { createApp } from "@/app";
import { loadConfig } from "@/config";
import { createLogger } from "@/lib/logger";

function main(): void {
  const config = loadConfig();
  const log = createLogger(config.logLevel);
  const app = createApp(config, { log });
  const server = app.listen(config.port, () => {
    log.info("@narrative-radar/api listening", {
      port: config.port,
      dataMode: config.dataMode,
    });
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
      log.info("shutting down", { signal });
      server.close(() => process.exit(0));
    });
  }
}

main();
