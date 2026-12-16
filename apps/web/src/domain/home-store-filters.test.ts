import { describe, expect, it } from "vitest";

import { clickCollectLabel, DEFAULT_HOME_STORE_FILTERS, filterHomeStores, topStoreOrigins } from "./home-store-filters";
import type { Store } from "./store";

function store(id: string, overrides: Partial<Store> = {}): Store {
  return {
    id,
    href: `/main/epiceries/${id}`,
    name: id,
    image: { src: "/x.png", alt: id },
    rating: 0,
    distanceMeters: 100,
    coordinates: { latitude: 45.43, longitude: 4.39 },
    status: { kind: "open" },
    description: "",
    pickupMinutes: 15,
    neighborhood: "",
    city: "Saint-Étienne",
    ...overrides,
  };
}

const stores = [
  store("a", { origins: ["Sénégal", "Ghana"], services: ["point-relais-colis"], promo: { label: "-10%", tone: "danger" } }),
  store("b", { status: { kind: "closed", opensAt: "14h" }, origins: ["Sénégal"], services: ["point-relais-colis", "transfert-argent"] }),
  store("c", { origins: ["Congo"], acceptsOrders: false }),
];

const ids = (list: Store[]) => list.map((item) => item.id);

describe("filterHomeStores", () => {
  it("keeps everything with the default filters", () => {
    expect(ids(filterHomeStores(stores, DEFAULT_HOME_STORE_FILTERS))).toEqual(["a", "b", "c"]);
  });

  it("applies the quick shortcuts", () => {
    expect(ids(filterHomeStores(stores, { ...DEFAULT_HOME_STORE_FILTERS, quick: "open" }))).toEqual(["a", "c"]);
    expect(ids(filterHomeStores(stores, { ...DEFAULT_HOME_STORE_FILTERS, quick: "promos" }))).toEqual(["a"]);
  });

  it("matches any checked origin and every checked service", () => {
    expect(ids(filterHomeStores(stores, { ...DEFAULT_HOME_STORE_FILTERS, origins: ["Ghana", "Congo"] }))).toEqual(["a", "c"]);
    expect(ids(filterHomeStores(stores, { ...DEFAULT_HOME_STORE_FILTERS, services: ["point-relais-colis", "transfert-argent"] }))).toEqual(["b"]);
    expect(ids(filterHomeStores(stores, { ...DEFAULT_HOME_STORE_FILTERS, services: ["click-collect"] }))).toEqual(["a", "b"]);
  });
});

describe("topStoreOrigins", () => {
  it("ranks origins by number of shops, then alphabetically", () => {
    expect(topStoreOrigins(stores)).toEqual(["Sénégal", "Congo", "Ghana"]);
    expect(topStoreOrigins(stores, 1)).toEqual(["Sénégal"]);
  });
});

describe("clickCollectLabel", () => {
  it("shows the express → standard range from the platform rules", () => {
    expect(clickCollectLabel(15, 20)).toBe("Click & Collect 15–20 min");
    expect(clickCollectLabel(20, 20)).toBe("Click & Collect 20 min");
  });
});
