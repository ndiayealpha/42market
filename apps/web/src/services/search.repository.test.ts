import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SearchFiltersState } from "@/src/domain/search";
import type { Store } from "@/src/domain/store";

const { list, search, listRecipes } = vi.hoisted(() => ({ list: vi.fn(), search: vi.fn(), listRecipes: vi.fn() }));

vi.mock("@/src/services/shops.api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/src/services/shops.api")>();
  return { ...actual, shopsApi: { ...actual.shopsApi, list }, productsApi: { ...actual.productsApi, search } };
});
vi.mock("@/src/services/recipes.repository", () => ({ recipesRepository: { list: listRecipes } }));

import { searchRepository } from "./search.repository";

const RENNES = { latitude: 48.1173, longitude: -1.6778 };
const SAINT_ETIENNE = { latitude: 45.4397, longitude: 4.3872 };
const FILTERS: SearchFiltersState = { promoOnly: false, storeSlug: "all", sort: "distance" };
const AREA = { coordinates: RENNES, radiusKm: 20, pickupTime: "15–20 min" };

function store(id: string, coordinates: { latitude: number; longitude: number }): Store {
  return {
    id,
    href: `/main/epiceries/${id}`,
    name: id,
    image: { src: "/img.jpg", alt: id },
    rating: 4.5,
    distanceMeters: 0,
    coordinates,
    status: { kind: "open" },
    description: "",
    pickupMinutes: 15,
    neighborhood: "Centre",
    city: "Rennes",
  };
}

beforeEach(() => {
  list.mockReset();
  search.mockReset().mockResolvedValue([]);
  listRecipes.mockReset().mockResolvedValue({ recipes: [] });
});

describe("searchRepository.search", () => {
  it("searches only the shops within the radius of the chosen place", async () => {
    list.mockResolvedValue([store("rennes-a", RENNES), store("stetienne", SAINT_ETIENNE), store("rennes-b", { latitude: 48.12, longitude: -1.68 })]);
    await searchRepository.search("mangue", FILTERS, AREA);
    expect(search).toHaveBeenCalledTimes(1);
    const shops = (search.mock.calls[0][0] as { shops: string }).shops.split(",");
    expect(shops.sort()).toEqual(["rennes-a", "rennes-b"]);
  });

  it("makes no product search when no shop is within reach", async () => {
    list.mockResolvedValue([store("stetienne", SAINT_ETIENNE)]);
    const summary = await searchRepository.search("mangue", FILTERS, AREA);
    expect(search).not.toHaveBeenCalled();
    expect(summary.totalResults).toBe(0);
    expect(summary.groups).toEqual([]);
  });

  it("sends at most the 50 nearest shops (API cap)", async () => {
    const stores = Array.from({ length: 60 }, (_, index) => store(`s${index}`, { latitude: RENNES.latitude + index * 0.001, longitude: RENNES.longitude }));
    list.mockResolvedValue(stores);
    await searchRepository.search("mangue", FILTERS, AREA);
    const shops = (search.mock.calls[0][0] as { shops: string }).shops.split(",");
    expect(shops).toHaveLength(50);
    expect(shops).toContain("s0");
    expect(shops).not.toContain("s59");
  });

  it("labels pickup with the platform delay, never a fixed express promise", async () => {
    list.mockResolvedValue([store("rennes-a", RENNES)]);
    search.mockResolvedValue([{ id: "p1", slug: "p1", name: "Mangue", packagingLabel: "1 pièce", price: 2, compareAtPrice: null, imageUrl: null, storeSlug: "rennes-a", storeName: "rennes-a", isOutOfStock: false, stockQuantity: 3, tag: null }]);
    const summary = await searchRepository.search("mangue", FILTERS, AREA);
    expect(summary.groups[0]?.pickupLabel).toBe("Retrait 15–20 min aux heures d'ouverture");
  });
});
