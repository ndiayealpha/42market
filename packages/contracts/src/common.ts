import { z } from "zod";

/**
 * A full instant as `Date#toISOString()` writes it ("2026-01-01T09:30:00.000Z")
 * — never a bare calendar date. Every `…Iso` field the API sends uses this,
 * so clients can always `new Date(value)` it (a client that appended its own
 * "T00:00:00Z" to one is exactly the bug this guards against).
 */
export const isoTimestampSchema = z.iso.datetime({ offset: true });

/**
 * Offset pagination, shared by every long list (orders, notifications, admin
 * messages): `cursor` is the index of the first row to return, `nextCursor`
 * the one to ask for next (null = last page). Offsets are fine at these
 * volumes, and keep a stable meaning across filters.
 */
export const PAGE_SIZE_MAX = 50;

export function paginationQuerySchema(defaultLimit: number) {
  return z.object({
    cursor: z.coerce.number().int().nonnegative().default(0),
    limit: z.coerce.number().int().min(1).max(PAGE_SIZE_MAX).default(defaultLimit),
  });
}

export const pageMetaSchema = z.object({
  nextCursor: z.number().int().nullable(),
  totalCount: z.number().int(),
});
export type PageMeta = z.infer<typeof pageMetaSchema>;

/** `nextCursor` for a page that started at `cursor`, held `limit` rows, out of `totalCount`. */
export function nextCursorOf(cursor: number, limit: number, totalCount: number): number | null {
  return cursor + limit < totalCount ? cursor + limit : null;
}
