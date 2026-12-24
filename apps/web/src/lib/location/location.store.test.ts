import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_PLACE, type UserPlace } from "@/src/domain/user-location";

import { migrateUserLocation, samePlace } from "./location.store";

type Store = typeof import("./location.store");
let store: Store;
const getUserLocationActions = () => store.getUserLocationActions();
const getUserLocationState = () => store.getUserLocationState();

const RENNES: UserPlace = { label: "Rennes (35000)", city: "Rennes", postalCode: "35000", coordinates: { latitude: 48.1114, longitude: -1.68 } };

describe("location store", () => {
  beforeEach(async () => {
    // A fresh store per test: a first visit, on the default place.
    const memory = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => void memory.set(key, value),
      removeItem: (key: string) => void memory.delete(key),
    });
    vi.resetModules();
    store = await import("./location.store");
  });

  it("changing only the radius keeps the source (the default place can still be replaced by detection)", () => {
    getUserLocationActions().setLocation(DEFAULT_PLACE, 20);
    expect(getUserLocationState()).toMatchObject({ radiusKm: 20, source: "default" });
    getUserLocationActions().setDetectedPlace(RENNES, "ip");
    expect(getUserLocationState()).toMatchObject({ place: RENNES, radiusKm: 20, source: "ip" });
  });

  it("a new place is the visitor's pick, never overwritten by detection", () => {
    getUserLocationActions().setLocation(RENNES, 10);
    expect(getUserLocationState().source).toBe("user");
    getUserLocationActions().setDetectedPlace(DEFAULT_PLACE, "ip");
    expect(getUserLocationState().place).toEqual(RENNES);
  });

  it("after a radius-only change, a detected place still applies", () => {
    getUserLocationActions().setDetectedPlace(RENNES, "ip");
    getUserLocationActions().setLocation(RENNES, 20);
    expect(getUserLocationState().source).toBe("ip");
    getUserLocationActions().setDetectedPlace({ ...RENNES, label: "Autour de moi", city: "" }, "browser");
    expect(getUserLocationState()).toMatchObject({ source: "browser", radiusKm: 20 });
  });
});

describe("migrateUserLocation", () => {
  it("v3: the default place saved as 'user' (radius-only change) is the default again", () => {
    expect(migrateUserLocation({ state: { place: DEFAULT_PLACE, radiusKm: 20, source: "user" } }, 3)).toEqual({
      state: { place: DEFAULT_PLACE, radiusKm: 20, source: "default" },
    });
  });

  it("v3: a real pick stays a pick, a detected place stays detected", () => {
    expect(migrateUserLocation({ state: { place: RENNES, radiusKm: 10, source: "user" } }, 3).state.source).toBe("user");
    expect(migrateUserLocation({ state: { place: RENNES, radiusKm: 10, source: "ip" } }, 3).state.source).toBe("ip");
  });

  it("v2 (no source): anything but the default place was a pick", () => {
    expect(migrateUserLocation({ state: { place: RENNES, radiusKm: 5 } }, 2).state.source).toBe("user");
    expect(migrateUserLocation({ state: { place: DEFAULT_PLACE, radiusKm: 5 } }, 2).state.source).toBe("default");
  });

  it("older or broken data starts again from the default", () => {
    expect(migrateUserLocation({ state: { city: "Lyon" } }, 1).state).toMatchObject({ place: DEFAULT_PLACE, source: "default" });
    expect(migrateUserLocation(null, 3).state.source).toBe("default");
  });

  it("samePlace compares label and position", () => {
    expect(samePlace(DEFAULT_PLACE, { ...DEFAULT_PLACE })).toBe(true);
    expect(samePlace(DEFAULT_PLACE, { ...DEFAULT_PLACE, coordinates: { latitude: 45.44, longitude: 4.3872 } })).toBe(false);
  });
});
