import type { GeoApproximateResponse, GeoPlaceDto, GeoSearchResponse, JoinWaitlistRequest } from "@42markets/contracts";

async function call<T>(path: string, init?: { method: "POST"; body: unknown }): Promise<T> {
  const response = await fetch(path, {
    method: init?.method ?? "GET",
    cache: "no-store",
    ...(init ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.body) } : {}),
  });
  const json: { data?: T; message?: string } = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message ?? "Une erreur est survenue. Réessayez dans un instant.");
  return json.data as T;
}

/** Place search and the "no shop near me" waitlist — public endpoints proxied by app/api/geo and app/api/waitlist. */
export const waitlistRepository = {
  async searchPlaces(query: string): Promise<GeoPlaceDto[]> {
    return (await call<GeoSearchResponse>(`/api/geo/search?q=${encodeURIComponent(query)}`)).places;
  },
  /** The visitor's likely town (from their IP) — null when unsure. */
  async approximatePlace(): Promise<GeoPlaceDto | null> {
    return (await call<GeoApproximateResponse>("/api/geo/approximate")).place;
  },
  join: (request: JoinWaitlistRequest) => call<unknown>("/api/waitlist", { method: "POST", body: request }),
  confirm: (token: string) => call<{ city: string; postalCode: string; unsubscribeToken: string }>("/api/waitlist/confirm", { method: "POST", body: { token } }),
  unsubscribe: (token: string) => call<unknown>("/api/waitlist/unsubscribe", { method: "POST", body: { token } }),
};
