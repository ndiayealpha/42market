import { describe, expect, it } from "vitest";

import {
  STORE_RECOMMENDATION_SPECIALTIES,
  toggleSpecialty,
  toStoreRecommendationInput,
  validateStoreRecommendation,
  type StoreRecommendationFormValues,
} from "./store-recommendation";

const empty: StoreRecommendationFormValues = {
  shopName: "",
  area: "",
  address: "",
  specialties: [],
  reason: "",
  shopContact: "",
  email: "",
  notifyWhenJoined: false,
};

const filled: StoreRecommendationFormValues = { ...empty, shopName: "  Épicerie Soleil d'Or ", area: "Bellevue" };

describe("toStoreRecommendationInput", () => {
  it("trims text and omits optional fields left empty", () => {
    expect(toStoreRecommendationInput({ ...filled, address: "   " })).toEqual({
      shopName: "Épicerie Soleil d'Or",
      area: "Bellevue",
      address: undefined,
      specialties: [],
      reason: undefined,
      shopContact: undefined,
      email: undefined,
      notifyWhenJoined: false,
    });
  });
});

describe("validateStoreRecommendation", () => {
  it("requires the shop name and the area", () => {
    expect(Object.keys(validateStoreRecommendation(empty)).sort()).toEqual(["area", "shopName"]);
  });

  it("accepts the two required fields alone", () => {
    expect(validateStoreRecommendation(filled)).toEqual({});
  });

  it("asks for an email only when the visitor wants to be told", () => {
    expect(validateStoreRecommendation({ ...filled, notifyWhenJoined: true }).email).toBe("Indiquez votre email pour être prévenu.");
    expect(validateStoreRecommendation({ ...filled, notifyWhenJoined: true, email: "awa@example.fr" })).toEqual({});
  });

  it("rejects an invalid email even without the notification", () => {
    expect(validateStoreRecommendation({ ...filled, email: "awa@" }).email).toBe("Indiquez une adresse email valide.");
  });
});

describe("toggleSpecialty", () => {
  it("adds then removes a specialty", () => {
    const [first] = STORE_RECOMMENDATION_SPECIALTIES;
    expect(toggleSpecialty([], first)).toEqual([first]);
    expect(toggleSpecialty([first], first)).toEqual([]);
  });
});
