import { describe, expect, it } from "vitest";

import {
  buildRecipeJsonLd,
  formatRecipeCountLabel,
  getAvailableIngredientProducts,
  getRecipeTotalPages,
  hasRecipePhoto,
  parseRecipePage,
  parseRecipeRegionFilter,
  parseRecipeSort,
  RECIPE_PLACEHOLDER_IMAGE,
  recipesWithPhotoFirst,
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
