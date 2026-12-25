import { describe, expect, it } from "vitest";

import {
  buildRecipeJsonLd,
  formatRecipeCountLabel,
  getAvailableIngredientProducts,
  getRecipeShops,
  getRecipeTotalPages,
  getShopIngredientProducts,
  hasRecipePhoto,
  isRecipeBasketComplete,
  parseRecipePage,
  parseRecipeRegionFilter,
  parseRecipeSort,
  RECIPE_PLACEHOLDER_IMAGE,
  recipeBasketFrom,
  recipesWithPhotoFirst,
  sumProductPrices,
  toRecipeRegionCounts,
  type Recipe,
  type RecipeIngredientProduct,
} from "./recipe";

const PRODUCT: RecipeIngredientProduct = {
  id: "prd_riz",
  slug: "riz",
  name: "Riz brisé",
  packagingLabel: "1 kg",
  price: 2.5,
  compareAtPrice: null,
  imageUrl: null,
  storeSlug: "loirivoire",
  storeName: "LoirIvoire",
  isAvailable: true,
};

function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: "r1",
    slug: "r1",
    title: "Recette",
    countries: ["Sénégal"],
    flag: "sn",
    region: "afrique-ouest",
    durationMinutes: 60,
    servings: 4,
    difficulty: "facile",
    description: "Une recette.",
    image: { src: "/x.jpg", alt: "x" },
    publishedAtIso: "2026-12-01T10:00:00.000Z",
    detail: {
      chefTipAuthor: "Chef",
      chefTip: "Astuce.",
      steps: [{ order: 1, title: "Étape 1", description: "Faire." }],
      ingredients: [
        { id: "i1", label: "Riz", quantityLabel: "1kg", product: PRODUCT },
        {
          id: "i2",
          label: "Poisson",
          quantityLabel: "500g",
          product: { ...PRODUCT, id: "prd_poisson", isAvailable: false },
        },
        { id: "i3", label: "Sel", quantityLabel: "1 pincée", product: null },
      ],
    },
    ...overrides,
  };
}

describe("getAvailableIngredientProducts", () => {
  it("keeps only ingredients linked to an in-stock product", () => {
    expect(
      getAvailableIngredientProducts(makeRecipe()).map(
        (ingredient) => ingredient.id,
      ),
    ).toEqual(["i1"]);
  });
});

describe("shops and basket of a recipe", () => {
  const otherShop = (id: string, price: number): RecipeIngredientProduct => ({ ...PRODUCT, id, price, storeSlug: "souk", storeName: "Souk des Saveurs" });
  const twoShops = makeRecipe({
    detail: {
      steps: [],
      ingredients: [
        { id: "i1", label: "Riz", quantityLabel: "1kg", product: PRODUCT },
        { id: "i2", label: "Poisson", quantityLabel: "500g", product: otherShop("p2", 6.1) },
        { id: "i3", label: "Tomate", quantityLabel: "1kg", product: otherShop("p3", 1.2) },
        { id: "i4", label: "Sel", quantityLabel: "1 pincée", product: null },
      ],
    },
  });

  it("sums prices to the cent", () => {
    expect(sumProductPrices([{ price: 0.1 }, { price: 0.2 }])).toBe(0.3);
    expect(sumProductPrices([])).toBe(0);
  });

  it("lists the shops selling an in-stock ingredient, the best-covered first", () => {
    expect(getRecipeShops(twoShops)).toEqual([
      { slug: "souk", name: "Souk des Saveurs" },
      { slug: "loirivoire", name: "LoirIvoire" },
    ]);
    // The out-of-stock poisson and the unlinked sel don't count.
    expect(getRecipeShops(makeRecipe()).map((shop) => shop.slug)).toEqual(["loirivoire"]);
  });

  it("keeps one shop's ingredients (the cabas holds a single shop)", () => {
    expect(getShopIngredientProducts(twoShops, "souk").map((ingredient) => ingredient.id)).toEqual(["i2", "i3"]);
    expect(getShopIngredientProducts(twoShops, "inconnue")).toEqual([]);
  });

  it("prices the basket from the best-covered shop only, never mixing shops", () => {
    expect(recipeBasketFrom(twoShops)).toBe(7.3);
    expect(recipeBasketFrom(makeRecipe())).toBe(2.5);
    expect(recipeBasketFrom(makeRecipe({ detail: { steps: [], ingredients: [] } }))).toBeNull();
  });

  it("calls the basket complete only when one shop has every ingredient", () => {
    expect(isRecipeBasketComplete(twoShops)).toBe(false);
    expect(isRecipeBasketComplete(makeRecipe())).toBe(false);
    const full = makeRecipe({ detail: { steps: [], ingredients: [{ id: "i1", label: "Riz", quantityLabel: "1kg", product: PRODUCT }] } });
    expect(isRecipeBasketComplete(full)).toBe(true);
  });
});

describe("parseRecipeSort / parseRecipeRegionFilter / parseRecipePage", () => {
  it("falls back to defaults on unknown values", () => {
    expect(parseRecipeSort("bogus")).toBe("recent");
    expect(parseRecipeSort("price-asc")).toBe("recent");
    expect(parseRecipeRegionFilter("bogus", ["afrique-ouest"])).toBe("all");
    expect(parseRecipePage("bogus")).toBe(1);
    expect(parseRecipePage("0")).toBe(1);
  });

  it("accepts known values", () => {
    expect(parseRecipeSort("duration-asc")).toBe("duration-asc");
    expect(parseRecipeRegionFilter("afrique-ouest", ["afrique-ouest"])).toBe(
      "afrique-ouest",
    );
    expect(parseRecipePage("3")).toBe(3);
  });
});

describe("getRecipeTotalPages", () => {
  it("is 12 per page, never below 1", () => {
    expect(getRecipeTotalPages(0)).toBe(1);
    expect(getRecipeTotalPages(12)).toBe(1);
    expect(getRecipeTotalPages(30)).toBe(3);
  });
});

describe("formatRecipeCountLabel", () => {
  it("treats 0 as plural, 1 as singular", () => {
    expect(formatRecipeCountLabel(0)).toBe("0 recettes");
    expect(formatRecipeCountLabel(1)).toBe("1 recette");
    expect(formatRecipeCountLabel(8)).toBe("8 recettes");
  });
});

describe("toRecipeRegionCounts", () => {
  it("puts 'all' first, then the known regions with recipes, in config order", () => {
    expect(
      toRecipeRegionCounts([
        { region: "maghreb", count: 1 },
        { region: "afrique-ouest", count: 2 },
      ]),
    ).toEqual([
      { region: "all", label: "Tous les Terroirs", count: 3 },
      { region: "afrique-ouest", label: "Afrique de l'Ouest", count: 2 },
      { region: "maghreb", label: "Maghreb", count: 1 },
    ]);
  });

  it("drops unknown or empty regions from the chips but keeps them in the total", () => {
    const counts = toRecipeRegionCounts([
      { region: "afrique-ouest", count: 1 },
      { region: "lune", count: 2 },
      { region: "asie", count: 0 },
    ]);
    expect(counts.map((entry) => entry.region)).toEqual([
      "all",
      "afrique-ouest",
    ]);
    expect(counts[0].count).toBe(3);
  });
});

describe("buildRecipeJsonLd", () => {
  it("describes the recipe without any rating, and escapes '<'", () => {
    const json = buildRecipeJsonLd({
      recipe: makeRecipe({ title: "</script>" }),
      canonicalUrl: "/main/recettes/r1",
    });
    expect(json).not.toContain("</script>");
    const parsed = JSON.parse(json);
    expect(parsed).toMatchObject({
      "@type": "Recipe",
      recipeYield: "4 portions",
      totalTime: "PT60M",
    });
    expect(parsed.recipeIngredient).toEqual([
      "Riz (1kg)",
      "Poisson (500g)",
      "Sel (1 pincée)",
    ]);
    expect(parsed.aggregateRating).toBeUndefined();
  });
});

describe("buildRecipeJsonLd with customer reviews", () => {
  it("adds the rating and the time split only when the recipe really has them", () => {
    const parsed = JSON.parse(
      buildRecipeJsonLd({
        recipe: makeRecipe({ rating: { average: 4.5, count: 2 }, prepMinutes: 20, cookMinutes: 40 }),
        canonicalUrl: "/main/recettes/r1",
      }),
    );
    expect(parsed.aggregateRating).toEqual({ "@type": "AggregateRating", ratingValue: 4.5, reviewCount: 2 });
    expect(parsed).toMatchObject({ prepTime: "PT20M", cookTime: "PT40M", totalTime: "PT60M" });
  });
});

describe("recipesWithPhotoFirst", () => {
  const photo = (id: string) => makeRecipe({ id, image: { src: `/recipes/${id}.jpg`, alt: id } });
  const placeholder = (id: string) => makeRecipe({ id, image: { src: RECIPE_PLACEHOLDER_IMAGE, alt: id } });
  const none = (id: string) => makeRecipe({ id, image: { src: undefined, alt: id } as Recipe["image"] });

  it("puts recipes with a photo of their dish first, keeping each group's order", () => {
    const ordered = recipesWithPhotoFirst([placeholder("a"), photo("b"), none("c"), photo("d"), placeholder("e")]);
    expect(ordered.map((recipe) => recipe.id)).toEqual(["b", "d", "a", "c", "e"]);
  });

  it("does not count the seed stand-in or a missing image as a photo", () => {
    expect(hasRecipePhoto(photo("a"))).toBe(true);
    expect(hasRecipePhoto(placeholder("a"))).toBe(false);
    expect(hasRecipePhoto(none("a"))).toBe(false);
  });
});
