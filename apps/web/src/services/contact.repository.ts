import type { ContactRequestInput as ContactRequestInputDto, ContactRequestResponse } from "@42markets/contracts";

import type { ContactRequest, ContactRequestInput } from "@/src/domain/contact";

export interface ContactRepository {
  /** Persisted by apps/api (`contact_requests`) and emailed to the team inbox — resolves once the message is saved. */
  submit(input: ContactRequestInput): Promise<ContactRequest>;
}

/** Carries the API's French message (e.g. rate limit, unknown shop) to the form. */
export class ContactSubmitError extends Error {}

const FALLBACK_ERROR = "Une erreur est survenue. Réessayez dans un instant.";

export const contactRepository: ContactRepository = {
  async submit(input) {
    let response: Response;
    try {
      response = await fetch("/api/contact-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input satisfies ContactRequestInputDto),
      });
    } catch {
      throw new ContactSubmitError(FALLBACK_ERROR);
    }

    const json: { data?: ContactRequestResponse; message?: string } = await response.json().catch(() => ({}));
    if (response.status === 429) throw new ContactSubmitError("Trop de messages envoyés. Patientez une minute avant de réessayer.");
    if (!response.ok || !json.data) throw new ContactSubmitError(response.status < 500 && json.message ? json.message : FALLBACK_ERROR);

    return { ...input, id: json.data.id, createdAtIso: json.data.createdAtIso };
  },
};
