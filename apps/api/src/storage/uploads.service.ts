import { IMAGE_UPLOAD_RULES, KBIS_UPLOAD_RULES } from "@42markets/contracts";
import { Injectable } from "@nestjs/common";
import { createId } from "@paralleldrive/cuid2";

import { AppError } from "../common/app-error.js";
import { sniffFileType } from "./file-sniffing.js";
import { StorageService } from "./storage.service.js";

/** What multer hands over (memory storage). */
export interface UploadedFileLike {
  buffer: Buffer;
  originalname: string;
  size: number;
}

/** Public files are served by the web app under this prefix (see apps/web `app/media/[...key]`). */
export const PUBLIC_MEDIA_PREFIX = "/media/";

@Injectable()
export class UploadsService {
  constructor(private readonly storage: StorageService) {}

  private check(file: UploadedFileLike | undefined, rules: { maxBytes: number; mimeTypes: readonly string[] }, label: string) {
    if (!file || file.size === 0) throw AppError.badRequest("FILE_REQUIRED", "Aucun fichier reçu.", [{ field: "file", message: "Fichier requis." }]);
    if (file.size > rules.maxBytes) {
      throw AppError.badRequest("FILE_TOO_LARGE", `${label} : ${Math.round(rules.maxBytes / 1024 / 1024)} Mo maximum.`, [{ field: "file", message: "Fichier trop lourd." }]);
    }
    const type = sniffFileType(file.buffer, rules.mimeTypes);
    if (!type) throw AppError.badRequest("FILE_TYPE_NOT_ALLOWED", `${label} : format non accepté.`, [{ field: "file", message: "Format non accepté." }]);
    return type;
  }

  /** A shop's photo (product, cover, gallery) — public as soon as it's stored. */
  async saveShopImage(shopId: string, file: UploadedFileLike | undefined): Promise<{ url: string }> {
    const type = this.check(file, IMAGE_UPLOAD_RULES, "Photo (JPEG, PNG ou WebP)");
    const key = `public/shops/${shopId}/${createId()}.${type.extension}`;
    await this.storage.put(key, file!.buffer, type.mimeType);
    return { url: `${PUBLIC_MEDIA_PREFIX}${key}` };
  }

  /** A shop's photo of a packed order — public behind an unguessable key, like product photos. */
  async saveOrderPhoto(shopId: string, file: UploadedFileLike | undefined): Promise<{ url: string }> {
    const type = this.check(file, IMAGE_UPLOAD_RULES, "Photo (JPEG, PNG ou WebP)");
    const key = `public/shops/${shopId}/orders/${createId()}.${type.extension}`;
    await this.storage.put(key, file!.buffer, type.mimeType);
    return { url: `${PUBLIC_MEDIA_PREFIX}${key}` };
  }

  /** An image of a home page promo (admin) — public behind an unguessable key. */
  async saveHomePromoImage(file: UploadedFileLike | undefined): Promise<{ url: string }> {
    const type = this.check(file, IMAGE_UPLOAD_RULES, "Image (JPEG, PNG ou WebP)");
    const key = `public/promos/${createId()}.${type.extension}`;
    await this.storage.put(key, file!.buffer, type.mimeType);
    return { url: `${PUBLIC_MEDIA_PREFIX}${key}` };
  }

  /** A photo of the global product base (admin import or sheet edit) — public behind an unguessable key. */
  async saveCatalogImage(file: UploadedFileLike | undefined): Promise<{ url: string }> {
    const type = this.check(file, IMAGE_UPLOAD_RULES, "Photo (JPEG, PNG ou WebP)");
    return this.putCatalogImage(file!.buffer, type);
  }

  /** Same, from bytes downloaded by apps/api (CSV `image` URL): null when they aren't an accepted image. */
  async saveCatalogImageBytes(bytes: Buffer): Promise<{ url: string } | null> {
    if (bytes.length === 0 || bytes.length > IMAGE_UPLOAD_RULES.maxBytes) return null;
    const type = sniffFileType(bytes, IMAGE_UPLOAD_RULES.mimeTypes);
    return type ? this.putCatalogImage(bytes, type) : null;
  }

  private async putCatalogImage(bytes: Buffer, type: { mimeType: string; extension: string }): Promise<{ url: string }> {
    const key = `public/catalog/${createId()}.${type.extension}`;
    await this.storage.put(key, bytes, type.mimeType);
    return { url: `${PUBLIC_MEDIA_PREFIX}${key}` };
  }

  /** The applicant's Kbis — private, namespaced by uploader so nobody can attach someone else's. */
  async saveKbis(userId: string, file: UploadedFileLike | undefined): Promise<{ key: string; fileName: string }> {
    const type = this.check(file, KBIS_UPLOAD_RULES, "Kbis (PDF, JPEG ou PNG)");
    const key = `private/kbis/${userId}/${createId()}.${type.extension}`;
    await this.storage.put(key, file!.buffer, type.mimeType);
    return { key, fileName: file!.originalname.slice(0, 255) };
  }

  /** The key must be one this user uploaded, and the file must still be there. */
  async assertOwnKbis(userId: string, key: string): Promise<void> {
    if (!key.startsWith(`private/kbis/${userId}/`) || key.includes("..") || !(await this.storage.exists(key))) {
      throw AppError.badRequest("KBIS_INVALID", "Le Kbis envoyé est introuvable : ajoutez-le à nouveau.", [{ field: "kbisFileName", message: "Fichier introuvable." }]);
    }
  }
}
