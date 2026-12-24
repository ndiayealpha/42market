/** A browser → Next.js route call that didn't succeed — carries the HTTP status so callers can tell "sign in first" (401) from a real failure. */
export class RequestError extends Error {
  constructor(
    readonly status: number,
    message = `Request failed (${status})`
  ) {
    super(message);
    this.name = "RequestError";
  }
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof RequestError && error.status === 401;
}

/** Throws a `RequestError` unless the response is 2xx. */
export function assertOk(response: Response): void {
  if (!response.ok) throw new RequestError(response.status);
}
