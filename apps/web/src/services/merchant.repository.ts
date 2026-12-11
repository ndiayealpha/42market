import type { MerchantApplicationRequest, MerchantApplicationResponse } from "@42markets/contracts";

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

export interface MerchantRepository {
  /** Creates the épicerie as PENDING (not listed until the team activates it) plus its application. */
  submit(input: MerchantApplicationInput): Promise<MerchantApplication>;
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
};
