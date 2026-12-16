import { isValidSiret } from "@42markets/contracts";

import { toCheck } from "../src/shops/siret-registry.service.js";

describe("isValidSiret", () => {
  it("checks the Luhn key over the 14 digits", () => {
    expect(isValidSiret("78012998703591")).toBe(true);
    expect(isValidSiret("78012998703592")).toBe(false);
    expect(isValidSiret("7801299870359")).toBe(false);
    expect(isValidSiret("7801299870359a")).toBe(false);
  });

  it("applies La Poste's own rule (digits summing to a multiple of 5)", () => {
    expect(isValidSiret("35600000000048")).toBe(false);
    expect(isValidSiret("35600000049837")).toBe(true);
  });
});

describe("toCheck (Recherche d'entreprises → form status)", () => {
  const SIRET = "78012998703591";

  it("only trusts an exact SIRET match", () => {
    expect(toCheck(SIRET, [])).toEqual({ status: "not-found" });
    expect(toCheck(SIRET, [{ nom_complet: "AUTRE", matching_etablissements: [{ siret: "78012998703592", etat_administratif: "A" }] }])).toEqual({ status: "not-found" });
  });

  it("reports an open establishment with its town, and a closed one", () => {
    const company = {
      nom_complet: "SAVEURS SAS",
      matching_etablissements: [{ siret: SIRET, etat_administratif: "A", code_postal: "42000", libelle_commune: "SAINT-ETIENNE", liste_enseignes: ["LOIRIVOIRE"] }],
    };
    expect(toCheck(SIRET, [company])).toEqual({ status: "active", name: "SAVEURS SAS (LOIRIVOIRE)", postalCode: "42000", city: "SAINT-ETIENNE" });
    const closed = { ...company, matching_etablissements: [{ ...company.matching_etablissements[0], etat_administratif: "F" }] };
    expect(toCheck(SIRET, [closed])).toEqual({ status: "closed", name: "SAVEURS SAS (LOIRIVOIRE)" });
  });

  it("finds the head office too, and hides non-public fields", () => {
    const company = { nom_complet: "EI DIALLO", siege: { siret: SIRET, etat_administratif: "A", code_postal: "[NON-DIFFUSIBLE]", libelle_commune: "[NON-DIFFUSIBLE]" } };
    expect(toCheck(SIRET, [company])).toEqual({ status: "active", name: "EI DIALLO", postalCode: null, city: null });
  });
});
