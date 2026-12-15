export class AppError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(message: string, options: { code: string; statusCode: number; cause?: unknown }) {
    super(message, { cause: options.cause });
    this.name = new.target.name;
    this.code = options.code;
    this.statusCode = options.statusCode;
  }
}

export class ConfigError extends AppError {
  constructor(message: string) {
    super(message, { code: "CONFIG_ERROR", statusCode: 500 });
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, { code: "VALIDATION_ERROR", statusCode: 400 });
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, { code: "NOT_FOUND", statusCode: 404 });
  }
}

export class UpstreamError extends AppError {
  constructor(message: string, options: { cause?: unknown } = {}) {
    super(message, { code: "UPSTREAM_ERROR", statusCode: 502, cause: options.cause });
  }
}
