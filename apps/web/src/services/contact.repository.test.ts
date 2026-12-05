import { afterEach, describe, expect, it, vi } from "vitest";

import { ContactSubmitError, contactRepository } from "./contact.repository";

const INPUT = { fullName: "Awa Koné", phone: "06 12 34 56 78", motif: "autre" as const, message: "Bonjour, une question." };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("contactRepository.submit", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("posts the message and returns the saved request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ success: true, data: { id: "ctc_1", createdAtIso: "2026-12-03T10:00:00.000Z" } }, 201));
    vi.stubGlobal("fetch", fetchMock);

    const saved = await contactRepository.submit(INPUT);

    expect(fetchMock).toHaveBeenCalledWith("/api/contact-requests", expect.objectContaining({ method: "POST", body: JSON.stringify(INPUT) }));
    expect(saved).toEqual({ ...INPUT, id: "ctc_1", createdAtIso: "2026-12-03T10:00:00.000Z" });
  });

  it("surfaces the API's message on a 4xx", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ code: "SHOP_NOT_FOUND", message: "Cette épicerie est introuvable." }, 400)));
    await expect(contactRepository.submit(INPUT)).rejects.toEqual(new ContactSubmitError("Cette épicerie est introuvable."));
  });

  it("explains the rate limit", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ message: "ThrottlerException" }, 429)));
    await expect(contactRepository.submit(INPUT)).rejects.toThrow(/Patientez une minute/);
  });

  it("never shows a raw server error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ message: "Internal server error" }, 500)));
    await expect(contactRepository.submit(INPUT)).rejects.toThrow("Une erreur est survenue. Réessayez dans un instant.");
  });
});
