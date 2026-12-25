import { describe, expect, it } from "vitest";

import { LEGAL_ENTITY, legalValue, listMissingLegalFields } from "./legal-entity";

describe("legal entity config", () => {
  it("lists every null field by dotted path", () => {
    const missing = listMissingLegalFields({ company: { name: null, siret: "123" }, emails: { dpo: null }, host: { name: "OVHcloud" } });
    expect(missing).toEqual(["company.name", "emails.dpo"]);
  });

  it("never ships an invented value: identity fields stay null until provided", () => {
    expect(LEGAL_ENTITY.company.siren).toBeNull();
    expect(LEGAL_ENTITY.company.siret).toBeNull();
    expect(LEGAL_ENTITY.emails.dpo).toBeNull();
    expect(listMissingLegalFields().length).toBeGreaterThan(0);
  });

  it("uses the production domain", () => {
    expect(LEGAL_ENTITY.site.url).toBe(`https://${LEGAL_ENTITY.site.domain}`);
    expect(LEGAL_ENTITY.site.domain).toBe("42markets.fr");
  });

  it("treats blank strings as missing", () => {
    expect(legalValue("  ")).toBeNull();
    expect(legalValue(null)).toBeNull();
    expect(legalValue(" 42 ")).toBe("42");
  });
});
