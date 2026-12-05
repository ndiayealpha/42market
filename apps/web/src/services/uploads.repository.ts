import { type DocumentUploadResponse, IMAGE_UPLOAD_RULES, type ImageUploadResponse, KBIS_UPLOAD_RULES } from "@42markets/contracts";

/** Carries the API's French message (format, size…) to the form. */
export class UploadError extends Error {}

function checkLocally(file: File, rules: { maxBytes: number; mimeTypes: readonly string[] }, label: string): void {
  if (!rules.mimeTypes.includes(file.type)) throw new UploadError(`${label} : format non accepté.`);
  if (file.size > rules.maxBytes) throw new UploadError(`${label} : ${Math.round(rules.maxBytes / 1024 / 1024)} Mo maximum.`);
}

async function upload<T>(url: string, file: File): Promise<T> {
  const body = new FormData();
  body.append("file", file);
  let response: Response;
  try {
    response = await fetch(url, { method: "POST", body });
  } catch {
    throw new UploadError("L'envoi a échoué. Vérifiez votre connexion et réessayez.");
  }
  const json: { data?: T; message?: string } = await response.json().catch(() => ({}));
  if (!response.ok || !json.data) throw new UploadError(response.status < 500 && json.message ? json.message : "L'envoi a échoué. Réessayez dans un instant.");
  return json.data;
}

/** Same rules as apps/api (`IMAGE_UPLOAD_RULES` / `KBIS_UPLOAD_RULES`) — checked here first to fail fast, re-checked there on the real bytes. */
export const uploadsRepository = {
  /** A photo for the active shop (product, cover, gallery) → its public "/media/…" URL. */
  async uploadShopImage(file: File): Promise<string> {
    checkLocally(file, IMAGE_UPLOAD_RULES, "Photo (JPEG, PNG ou WebP)");
    return (await upload<ImageUploadResponse>("/api/merchant/images", file)).url;
  },

  /** The Kbis of "Ouvrir ma boutique" → a private storage key to send with the application. */
  async uploadKbis(file: File): Promise<DocumentUploadResponse> {
    checkLocally(file, KBIS_UPLOAD_RULES, "Kbis (PDF, JPEG ou PNG)");
    return upload<DocumentUploadResponse>("/api/uploads/kbis", file);
  },
};
