/** Raised by every back-office call: `message` is the API's own French message, `fieldErrors` points at form fields. */
export class MerchantApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | undefined,
    readonly fieldErrors: { field: string; message: string }[] = []
  ) {
    super(message);
    this.name = "MerchantApiError";
  }
}

/**
 * Client-side call to the active shop's back-office through this app's
 * `/api/merchant/*` proxy (app/api/merchant/[...path]/route.ts), which
 * picks the shop server-side; apps/api checks the membership.
 */
export async function merchantApi<T>(path: string, init?: { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown }): Promise<T> {
  const response = await fetch(`/api/merchant/${path}`, {
    method: init?.method ?? "GET",
    cache: "no-store",
    ...(init?.body !== undefined ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.body) } : {}),
  });
  const json: { data?: T; message?: string; code?: string; fieldErrors?: { field: string; message: string }[] } = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new MerchantApiError(json.message ?? "Une erreur est survenue. Réessayez dans un instant.", response.status, json.code, json.fieldErrors);
  }
  return json.data as T;
}
