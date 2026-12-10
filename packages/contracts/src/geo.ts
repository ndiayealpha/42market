import { z } from "zod";

/** Default search radius around the visitor's place. */
export const DEFAULT_SEARCH_RADIUS_KM = 5;
export const SEARCH_RADIUS_OPTIONS_KM = [2, 5, 10] as const;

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
