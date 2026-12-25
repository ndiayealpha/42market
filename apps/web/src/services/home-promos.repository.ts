import { type HomePromosResponse, homePromosResponseSchema } from "@42markets/contracts";

/** The home page rail for a visitor at `position` (rounded, see `homePromoPosition`): published, active, in-period promos meant for their zone. */
export async function fetchHomePromos(position: { lat: number; lng: number } | null): Promise<HomePromosResponse> {
  const query = position ? `?lat=${position.lat}&lng=${position.lng}` : "";
  const response = await fetch(`/api/home-promos${query}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Impossible de charger les offres en cours.");
  const json = (await response.json()) as { data?: unknown };
  return homePromosResponseSchema.parse(json.data);
}
