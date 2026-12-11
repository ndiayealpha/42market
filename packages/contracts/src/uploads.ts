import { z } from "zod";

/** Photos (products, shop cover/gallery) — public once uploaded. */
export const IMAGE_UPLOAD_RULES = { maxBytes: 5 * 1024 * 1024, mimeTypes: ["image/jpeg", "image/png", "image/webp"] } as const;
/** The Kbis (or INSEE certificate) — private: only the platform team reads it. */
export const KBIS_UPLOAD_RULES = { maxBytes: 10 * 1024 * 1024, mimeTypes: ["application/pdf", "image/jpeg", "image/png"] } as const;

/** A public image: `url` is site-relative ("/media/…"), usable as is in `imageUrl`/`coverPhotoUrl`. */
export const imageUploadResponseSchema = z.object({ url: z.string() });
export type ImageUploadResponse = z.infer<typeof imageUploadResponseSchema>;

/** A private document: `key` goes into the application, never a URL. */
export const documentUploadResponseSchema = z.object({ key: z.string(), fileName: z.string() });
export type DocumentUploadResponse = z.infer<typeof documentUploadResponseSchema>;
