import { z } from "zod";

/** Default search radius around the visitor's place. */
export const DEFAULT_SEARCH_RADIUS_KM = 5;
export const SEARCH_RADIUS_OPTIONS_KM = [2, 5, 10, 20] as const;

/** Metropolitan France + Corsica — a place outside is refused rather than misplaced. */
export const latitudeSchema = z.number().min(41).max(51.5);
export const longitudeSchema = z.number().min(-5.5).max(10);

export const geoSearchQuerySchema = z.object({ q: z.string().trim().min(2).max(120) });

/** One place the visitor can pick: a commune, a postal code area or an address. */
export const geoPlaceSchema = z.object({
  label: z.string(),
  postalCode: z.string(),
  city: z.string(),
  latitude: z.number(),
  longitude: z.number(),
});
export type GeoPlaceDto = z.infer<typeof geoPlaceSchema>;

export const geoSearchResponseSchema = z.object({ places: z.array(geoPlaceSchema) });
export type GeoSearchResponse = z.infer<typeof geoSearchResponseSchema>;

/** Communes by postal code, or by the start of their name — exactly one of the two. */
export const communesQuerySchema = z
  .object({
    postalCode: z.string().trim().regex(/^\d{5}$/).optional(),
    name: z.string().trim().min(2).max(80).optional(),
  })
  .refine((query) => (query.postalCode === undefined) !== (query.name === undefined), { message: "postalCode ou name, un seul des deux." });
export type CommunesQuery = z.infer<typeof communesQuerySchema>;

export const communeSchema = z.object({ name: z.string(), postalCodes: z.array(z.string()) });
export type CommuneDto = z.infer<typeof communeSchema>;

/** `available: false` when the public service couldn't be reached — an empty list then proves nothing. */
export const communesResponseSchema = z.object({ communes: z.array(communeSchema), available: z.boolean() });
export type CommunesResponse = z.infer<typeof communesResponseSchema>;

/** The visitor's likely town, guessed from their IP on a first visit — null when unsure. */
export const geoApproximateResponseSchema = z.object({ place: geoPlaceSchema.nullable() });
export type GeoApproximateResponse = z.infer<typeof geoApproximateResponseSchema>;
