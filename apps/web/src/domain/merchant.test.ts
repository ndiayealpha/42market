import { describe, expect, it } from "vitest";

import {
  communeErrors,
  findCommune,
  hasMerchantApplicationErrors,
  normalizeCommuneName,
  normalizeSiret,
  siretRegistryError,
  toCommuneOptions,
  validateMerchantApplication,
  type MerchantApplicationInput,
} from "./merchant";

function makeInput(overrides: Partial<MerchantApplicationInput> = {}): MerchantApplicationInput {
  return {
    managerName: "Amadou Diallo",
    storeName: "Loirivoire Marché Exotique",
    siret: "89412345600010",
    address: "14 rue du Général Leclerc",
    city: "Saint-Étienne",
    postalCode: "42000",
    phone: "06 12 34 56 78",
    email: "contact@mon-epicerie.fr",
    specialties: ["afrique-ouest"],
    services: [],
    estimatedReferenceCount: 300,
    plan: "decouverte",
    kbisFileName: "kbis.pdf",
    ...overrides,
  };
}

describe("validateMerchantApplication", () => {
  it("returns no errors for a valid input", () => {
    expect(hasMerchantApplicationErrors(validateMerchantApplication(makeInput()))).toBe(false);
  });

  it("flags a SIRET that isn't exactly 14 digits", () => {
    expect(validateMerchantApplication(makeInput({ siret: "1234" })).siret).toBeDefined();
  });

  it("flags a SIRET whose check digit is wrong, accepts one typed with spaces", () => {
    expect(validateMerchantApplication(makeInput({ siret: "89412345600012" })).siret).toMatch(/clé de contrôle/);
    expect(validateMerchantApplication(makeInput({ siret: "894 123 456 00010" })).siret).toBeUndefined();
  });

  it("flags a postal code that isn't 5 digits", () => {
    expect(validateMerchantApplication(makeInput({ postalCode: "abc" })).postalCode).toBeDefined();
  });

  it("flags an invalid email", () => {
    expect(validateMerchantApplication(makeInput({ email: "not-an-email" })).email).toBeDefined();
  });

  it("flags a missing Kbis file", () => {
    expect(validateMerchantApplication(makeInput({ kbisFileName: "" })).kbisFileName).toBeDefined();
  });
});

describe("SIRET and communes helpers", () => {
  it("strips the separators a Kbis prints", () => {
    expect(normalizeSiret(" 894 123.456-00010 ")).toBe("89412345600010");
  });

  it("compares town names regardless of accents, case, hyphens and « St »", () => {
    expect(normalizeCommuneName("SAINT-ETIENNE")).toBe("saint etienne");
    expect(normalizeCommuneName("St-Étienne")).toBe("saint etienne");
    expect(normalizeCommuneName("Ste Foy-lès-Lyon")).toBe("sainte foy les lyon");
    const communes = [{ name: "Saint-Étienne", postalCodes: ["42000", "42100"] }];
    expect(findCommune(communes, "st etienne")?.name).toBe("Saint-Étienne");
    expect(findCommune(communes, "Firminy")).toBeUndefined();
    expect(findCommune(communes, "  ")).toBeUndefined();
  });

  it("offers one option per postal code, capped", () => {
    const communes = [
      { name: "Saint-Étienne", postalCodes: ["42000", "42100"] },
      { name: "Saint-Étienne-du-Rouvray", postalCodes: ["76800"] },
    ];
    expect(toCommuneOptions(communes)).toEqual([
      { city: "Saint-Étienne", postalCode: "42000" },
      { city: "Saint-Étienne", postalCode: "42100" },
      { city: "Saint-Étienne-du-Rouvray", postalCode: "76800" },
    ]);
    expect(toCommuneOptions(communes, 2)).toHaveLength(2);
  });
});

describe("registry-backed checks", () => {
  it("turns Sirene's verdict into a SIRET error only when it refuses", () => {
    expect(siretRegistryError(undefined)).toBeUndefined();
    expect(siretRegistryError({ status: "unavailable" })).toBeUndefined();
    expect(siretRegistryError({ status: "active", name: "X", postalCode: null, city: null })).toBeUndefined();
    expect(siretRegistryError({ status: "not-found" })).toMatch(/introuvable/);
    expect(siretRegistryError({ status: "closed", name: "ANCIENNE SAS" })).toMatch(/fermé.*ANCIENNE SAS/);
  });

  it("checks that the town matches the postal code", () => {
    const lookup = { available: true, communes: [{ name: "Saint-Étienne", postalCodes: ["42000"] }] };
    expect(communeErrors({ city: "Saint-Etienne", postalCode: "42000" }, lookup)).toEqual({});
    expect(communeErrors({ city: "", postalCode: "42000" }, lookup)).toEqual({});
    expect(communeErrors({ city: "Lyon", postalCode: "42000" }, lookup).city).toMatch(/42000/);
    expect(communeErrors({ city: "Lyon", postalCode: "00000" }, { available: true, communes: [] })).toEqual({ postalCode: "Code postal inconnu." });
    expect(communeErrors({ city: "Lyon", postalCode: "00000" }, { available: false, communes: [] })).toEqual({});
    expect(communeErrors({ city: "Lyon", postalCode: "00000" }, undefined)).toEqual({});
  });
});
