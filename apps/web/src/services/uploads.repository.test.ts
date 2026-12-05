import { afterEach, describe, expect, it, vi } from "vitest";

import { UploadError, uploadsRepository } from "./uploads.repository";

afterEach(() => vi.unstubAllGlobals());

const file = (type: string, size = 10) => new File([new Uint8Array(size)], "photo", { type });

describe("uploadsRepository", () => {
  it("refuses a wrong format or an oversized photo before sending anything", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect(uploadsRepository.uploadShopImage(file("image/gif"))).rejects.toThrow(/format non accepté/);
    await expect(uploadsRepository.uploadShopImage(file("image/png", 6 * 1024 * 1024))).rejects.toThrow(/5 Mo maximum/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns the public URL of an uploaded photo", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: { url: "/media/public/shops/s/x.png" } }), { status: 201 })));
    await expect(uploadsRepository.uploadShopImage(file("image/png"))).resolves.toBe("/media/public/shops/s/x.png");
  });

  it("surfaces the API's message when it refuses the file", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "Kbis (PDF, JPEG ou PNG) : format non accepté." }), { status: 400 })));
    const promise = uploadsRepository.uploadKbis(file("application/pdf"));
    await expect(promise).rejects.toBeInstanceOf(UploadError);
    await expect(promise).rejects.toThrow("Kbis (PDF, JPEG ou PNG) : format non accepté.");
  });
});
