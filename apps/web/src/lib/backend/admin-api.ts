/** Raised by every admin call: `message` is apps/api's own French message. */
export class AdminApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | undefined,
    readonly fieldErrors: Array<{ field: string; message: string }> = []
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

/** Client-side call to the platform back-office through `app/api/admin/[...path]`. */
export async function adminApi<T>(path: string, init?: { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown }): Promise<T> {
  const isUpload = init?.body instanceof FormData;
  const response = await fetch(`/api/admin/${path}`, {
    method: init?.method ?? "GET",
    cache: "no-store",
    ...(init?.body !== undefined
      ? isUpload
        ? { body: init.body as FormData }
        : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.body) }
      : {}),
  });
  const json: { data?: T; message?: string; code?: string; fieldErrors?: Array<{ field: string; message: string }> } = await response.json().catch(() => ({}));
  if (!response.ok) throw new AdminApiError(json.message ?? "Une erreur est survenue. Réessayez dans un instant.", response.status, json.code, json.fieldErrors);
  return json.data as T;
}
