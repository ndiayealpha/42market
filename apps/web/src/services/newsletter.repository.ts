import type { NewsletterSubscribeRequest } from "@42markets/contracts";

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json: { data?: T; message?: string } = await response.json().catch(() => ({}));
  if (response.status === 429) throw new Error("Trop de tentatives. Réessayez dans une minute.");
  if (!response.ok) throw new Error(json.message ?? "Une erreur est survenue. Réessayez dans un instant.");
  return json.data as T;
}

/** Footer "Newsletter Bons Plans" — public endpoints proxied by app/api/newsletter. */
export const newsletterRepository = {
  subscribe: (request: NewsletterSubscribeRequest) => post<{ subscribed: true }>("/api/newsletter", request),
  confirm: (token: string) => post<{ unsubscribeToken: string }>("/api/newsletter/confirm", { token }),
  unsubscribe: (token: string) => post<unknown>("/api/newsletter/unsubscribe", { token }),
};
