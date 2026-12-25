import type { ProductDto } from "@42markets/contracts";
import { describe, expect, it } from "vitest";

import { toNewArrival } from "./new-arrivals.repository";

const dto: ProductDto = {
  id: "p1",
  slug: "mangue",
  name: "Mangue",
  description: "",
  packagingLabel: "la pièce",
  price: 2,
  compareAtPrice: null,
  promoEndsAtIso: null,
  isShortDated: false,
  imageUrl: null,
  galleryImageUrls: [],
  tag: null,
  origin: null,
  aisleSlug: "fruits",
  aisleLabel: "Fruits",
  isOutOfStock: false,
  isLowStock: false,
  stockQuantity: 10,
  isNew: true,
  storeSlug: "dupont",
  storeName: "Chez Dupont",
};

describe("toNewArrival", () => {
  it("keeps the crossed-out price while a promotion runs, so the card can show it", () => {
    expect(toNewArrival({ ...dto, compareAtPrice: 3 })).toMatchObject({ price: 2, compareAtPrice: 3 });
  });

  it("has none for a product that isn't on promotion", () => {
    expect(toNewArrival(dto).compareAtPrice).toBeUndefined();
  });

  it("links to the product's own page and shows the price per unit", () => {
    expect(toNewArrival(dto)).toMatchObject({ storeSlug: "dupont", productSlug: "mangue", unit: "/ la pièce" });
  });
});
