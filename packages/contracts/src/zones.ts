import { z } from "zod";

import { isoTimestampSchema } from "./common.js";
import { latitudeSchema, longitudeSchema } from "./geo.js";

/** The zone as the public sees it. */
export const zoneRefSchema = z.object({ slug: z.string(), name: z.string() });
export type ZoneRefDto = z.infer<typeof zoneRefSchema>;

/** `GET /geo/zone?lat=&lng=` — same bounds as the rest of the geo endpoints (metropolitan France + Corsica). */
export const geoZoneQuerySchema = z.object({
  lat: z.coerce.number().pipe(latitudeSchema),
  lng: z.coerce.number().pipe(longitudeSchema),
});
export type GeoZoneQuery = z.infer<typeof geoZoneQuerySchema>;

/** The active zone containing the point — null when the place is outside every zone. */
export const geoZoneResponseSchema = z.object({ zone: zoneRefSchema.nullable() });
export type GeoZoneResponse = z.infer<typeof geoZoneResponseSchema>;

// ── Admin ────────────────────────────────────────────────────────────────────

export const ZONE_RADIUS_KM_MAX = 200;

/** Lowercase words joined by hyphens ("saint-etienne"). */
export const zoneSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Minuscules, chiffres et tirets uniquement (ex. saint-etienne).");

export const adminZoneSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  countryCode: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  radiusKm: z.number().int(),
  isActive: z.boolean(),
  /** Shops attached to the zone (whatever their status). */
  shopCount: z.number().int(),
  createdAtIso: isoTimestampSchema,
});
export type AdminZoneDto = z.infer<typeof adminZoneSchema>;

export const adminZonesResponseSchema = z.object({ zones: z.array(adminZoneSchema) });
export type AdminZonesResponse = z.infer<typeof adminZonesResponseSchema>;

const zoneFields = {
  name: z.string().trim().min(2).max(80),
  slug: zoneSlugSchema,
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  radiusKm: z.number().int().min(1).max(ZONE_RADIUS_KM_MAX),
  isActive: z.boolean(),
};

export const createAdminZoneSchema = z.object({ ...zoneFields, isActive: zoneFields.isActive.default(true) });
export type CreateAdminZoneRequest = z.infer<typeof createAdminZoneSchema>;

/** Zones are never deleted (shops reference them): deactivate instead. */
export const updateAdminZoneSchema = z
  .object(zoneFields)
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, "Aucune modification.")
  .refine((patch) => (patch.latitude === undefined) === (patch.longitude === undefined), {
    message: "Indiquez la latitude et la longitude ensemble.",
    path: ["latitude"],
  });
export type UpdateAdminZoneRequest = z.infer<typeof updateAdminZoneSchema>;

/** Attaches a shop to a zone, or detaches it (null). */
export const assignShopZoneSchema = z.object({ zoneId: z.string().min(1).nullable() });
export type AssignShopZoneRequest = z.infer<typeof assignShopZoneSchema>;
