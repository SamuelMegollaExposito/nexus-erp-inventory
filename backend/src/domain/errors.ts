/**
 * @description Base class for every expected, client-facing error raised by the
 * application layer. The HTTP error handler translates these into JSON
 * responses using {@link AppError.statusCode} and {@link AppError.code}.
 */
export abstract class AppError extends Error {
  /** HTTP status code associated with the error. */
  abstract readonly statusCode: number;
  /** Stable, machine-readable error code. */
  abstract readonly code: string;

  /**
   * @param message - Human-readable description of the failure.
   * @param details - Optional structured payload that helps clients react to the error.
   */
  constructor(
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** Raised when the request payload is syntactically valid but semantically wrong. */
export class ValidationError extends AppError {
  readonly statusCode = 400;
  readonly code = 'VALIDATION_ERROR';
}

/** Raised when credentials or tokens are missing or invalid. */
export class UnauthorizedError extends AppError {
  readonly statusCode = 401;
  readonly code = 'UNAUTHORIZED';
}

/** Raised when an authenticated user lacks the required role. */
export class ForbiddenError extends AppError {
  readonly statusCode = 403;
  readonly code = 'FORBIDDEN';
}

/** Raised when a requested resource does not exist. */
export class NotFoundError extends AppError {
  readonly statusCode = 404;
  readonly code = 'NOT_FOUND';

  /**
   * @param resource - Resource name, e.g. `Product`.
   * @param id - Identifier that was looked up.
   */
  constructor(resource: string, id: string) {
    super(`${resource} '${id}' was not found`, { resource, id });
  }
}

/** Raised when an operation conflicts with the current state of a resource. */
export class ConflictError extends AppError {
  readonly statusCode = 409;
  readonly code: string;

  /**
   * @param message - Human-readable description of the conflict.
   * @param code - Specific conflict code (defaults to `CONFLICT`).
   * @param details - Optional structured context.
   */
  constructor(message: string, code = 'CONFLICT', details?: unknown) {
    super(message, details);
    this.code = code;
  }
}

/** Describes a single product that cannot satisfy a requested quantity. */
export interface StockShortage {
  productId: string;
  sku: string;
  name: string;
  requested: number;
  available: number;
}

/**
 * Raised when one or more products do not have enough stock. Throwing it inside
 * a database transaction triggers a full rollback.
 */
export class InsufficientStockError extends AppError {
  readonly statusCode = 409;
  readonly code = 'INSUFFICIENT_STOCK';

  /**
   * @param shortages - Every product line that could not be fulfilled.
   */
  constructor(public readonly shortages: StockShortage[]) {
    super(
      `Insufficient stock for ${shortages.length} product(s): ${shortages
        .map((s) => `${s.sku} (requested ${s.requested}, available ${s.available})`)
        .join(', ')}`,
      { shortages },
    );
  }
}
