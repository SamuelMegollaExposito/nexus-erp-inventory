import type { ApiErrorBody, StockShortage } from './types';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
const TOKEN_KEY = 'nexus-erp.token';

/** Error thrown for every non-2xx API response. */
export class ApiError extends Error {
  /**
   * @param status - HTTP status code.
   * @param code - Machine-readable error code from the API.
   * @param message - Human-readable message.
   * @param details - Optional structured details.
   */
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Stock shortages attached to an `INSUFFICIENT_STOCK` error, if any. */
  get shortages(): StockShortage[] {
    if (this.code !== 'INSUFFICIENT_STOCK') return [];
    const details = this.details as { shortages?: StockShortage[] } | undefined;
    return details?.shortages ?? [];
  }
}

/** Token persistence (localStorage) shared by the client and the auth context. */
export const tokenStorage = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (token: string): void => localStorage.setItem(TOKEN_KEY, token),
  clear: (): void => localStorage.removeItem(TOKEN_KEY),
};

let onUnauthorized: (() => void) | null = null;

/**
 * @description Registers a callback invoked when the API answers `401`
 * (expired or revoked token).
 * @param handler - Callback, typically a logout.
 */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    return new ApiError(response.status, body.error.code, body.error.message, body.error.details);
  } catch {
    return new ApiError(response.status, 'HTTP_ERROR', response.statusText || 'Request failed');
  }
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = tokenStorage.get();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized?.();
    throw await toApiError(response);
  }
  return response;
}

/**
 * @description Performs a JSON request against the API.
 * @param path - Path relative to `/api/v1`, including any query string.
 * @param init - Fetch options; `json` is serialized as the request body.
 * @returns The parsed JSON response.
 * @throws {ApiError} For non-2xx responses.
 */
export async function apiRequest<T>(
  path: string,
  init: Omit<RequestInit, 'body'> & { json?: unknown } = {},
): Promise<T> {
  const { json, ...rest } = init;
  const response = await send(path, {
    ...rest,
    body: json === undefined ? undefined : JSON.stringify(json),
  });
  return (await response.json()) as T;
}

/**
 * @description Downloads a binary resource and triggers a browser download.
 * @param path - Path relative to `/api/v1`.
 * @param fallbackName - File name used when the server sends none.
 * @throws {ApiError} For non-2xx responses.
 */
export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const response = await send(path);
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/**
 * @description Serializes defined, non-empty values into a query string.
 * @param params - Query parameters.
 * @returns A string such as `?page=1&search=ssd`, or an empty string.
 */
export function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}
