import type { CommunesResponse } from "@42markets/contracts";

/** `GET /api/geo/communes` → apps/api → geo.api.gouv.fr. Exactly one of `postalCode` or `name`. */
export const communesRepository = {
  async search(query: { postalCode: string } | { name: string }): Promise<CommunesResponse> {
    const params = new URLSearchParams(query);
    const response = await fetch(`/api/geo/communes?${params}`, { cache: "no-store" });
    const json: { data?: CommunesResponse } = await response.json().catch(() => ({}));
    // Down or refused: say "unavailable" rather than "no such town" — the form then trusts what was typed.
    return response.ok && json.data ? json.data : { communes: [], available: false };
  },
};
