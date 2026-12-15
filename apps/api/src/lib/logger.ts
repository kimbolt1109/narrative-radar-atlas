export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogSink {
  debug(message: string): void;
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

export interface Logger {
  debug(message: string, meta?: Readonly<Record<string, unknown>>): void;
  info(message: string, meta?: Readonly<Record<string, unknown>>): void;
  warn(message: string, meta?: Readonly<Record<string, unknown>>): void;
  error(message: string, meta?: Readonly<Record<string, unknown>>): void;
}

export const LOG_LEVELS: readonly LogLevel[] = ["debug", "info", "warn", "error"];

const LEVEL_RANK: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export function isLogLevel(value: string): value is LogLevel {
  return LOG_LEVELS.some((level) => level === value);
}

export function createLogger(level: LogLevel, sink: LogSink = console): Logger {
  const threshold = LEVEL_RANK[level];
  return {
    debug: (message, meta) => write("debug", message, meta),
    info: (message, meta) => write("info", message, meta),
    warn: (message, meta) => write("warn", message, meta),
    error: (message, meta) => write("error", message, meta),
  };

  function write(
    messageLevel: LogLevel,
    message: string,
    meta: Readonly<Record<string, unknown>> | undefined,
  ): void {
    if (LEVEL_RANK[messageLevel] < threshold) {
      return;
    }
    const suffix =
      meta === undefined || Object.keys(meta).length === 0 ? "" : ` ${JSON.stringify(meta)}`;
    sink[messageLevel](`[${messageLevel}] ${message}${suffix}`);
  }
}
