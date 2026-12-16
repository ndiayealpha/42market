import type { MerchantApplicationRequest, MerchantApplicationResponse, SiretCheckDto } from "@42markets/contracts";

import type { MerchantApplication, MerchantApplicationErrors, MerchantApplicationInput } from "@/src/domain/merchant";

/** Carries the backend's per-field messages (e.g. a SIRET already registered) so the form can show them next to the right input. */
export class MerchantApplicationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: MerchantApplicationErrors = {}
  ) {
    super(message);
    this.name = "MerchantApplicationError";
  }
}

/** The proxy found no usable backend session (401): the applicant must sign in again. */
export class SessionExpiredError extends Error {
  constructor() {
    super("Votre session a expiré.");
    this.name = "SessionExpiredError";
  }
}

export interface MerchantRepository {
  /** Creates the épicerie as PENDING (not listed until the team activates it) plus its application. */
  submit(input: MerchantApplicationInput): Promise<MerchantApplication>;
  /** What the national company register (Sirene) says about this SIRET; `unavailable` when it can't be asked. */
  checkSiret(siret: string): Promise<SiretCheckDto>;
}

/** `POST /api/merchant-applications` → apps/api `POST /api/v1/merchant-applications`. Client-side only (the form is a Client Component). */
export const merchantRepository: MerchantRepository = {
  async submit(input) {
    const response = await fetch("/api/merchant-applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input satisfies MerchantApplicationRequest),
    });
    const json: {
      message?: string;
      data?: MerchantApplicationResponse;
      fieldErrors?: Array<{ field: string; message: string }>;
    } = await response.json().catch(() => ({}));

    if (!response.ok || !json.data) {
      const fieldErrors: MerchantApplicationErrors = {};
      for (const error of json.fieldErrors ?? []) {
        (fieldErrors as Record<string, string>)[error.field] = error.message;
      }
      throw new MerchantApplicationError(json.message ?? "Une erreur est survenue. Réessayez dans un instant.", fieldErrors);
    }

    return { ...input, id: json.data.id, shopSlug: json.data.shopSlug, createdAtIso: json.data.createdAtIso };
  },
  async checkSiret(siret) {
    const response = await fetch(`/api/merchant-applications/siret/${encodeURIComponent(siret)}`, { cache: "no-store" });
    // The backend session is gone (the page may still look signed in): say so instead of blaming Sirene.
    if (response.status === 401) throw new SessionExpiredError();
    const json: { data?: SiretCheckDto } = await response.json().catch(() => ({}));
    return response.ok && json.data ? json.data : { status: "unavailable" };
  },
};
