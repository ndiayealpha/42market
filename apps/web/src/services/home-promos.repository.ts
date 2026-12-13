import { type HomePromosResponse, homePromosResponseSchema } from "@42markets/contracts";

/** The home page rail as configured in the admin space (published, active, in-period promos only). */
export async function fetchHomePromos(): Promise<HomePromosResponse> {
  const response = await fetch("/api/home-promos", { cache: "no-store" });
  if (!response.ok) throw new Error("Impossible de charger les offres en cours.");
  const json = (await response.json()) as { data?: unknown };
  return homePromosResponseSchema.parse(json.data);
}
