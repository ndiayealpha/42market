import { z } from "zod";

export const favoriteKindSchema = z.enum(["product", "store", "recipe"]);
export type FavoriteKindDto = z.infer<typeof favoriteKindSchema>;

export const favoriteIdsResponseSchema = z.object({
  itemIds: z.array(z.string()),
});
export type FavoriteIdsResponse = z.infer<typeof favoriteIdsResponseSchema>;
