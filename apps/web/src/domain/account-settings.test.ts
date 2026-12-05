import { describe, expect, it } from "vitest";

import { formatSecurityLabel, maskPhone } from "./account-settings";

describe("maskPhone", () => {
  it("masks the middle groups of a +33-style number, keeping the first 3 and the last", () => {
    expect(maskPhone("+33 6 42 18 90 18")).toBe("+33 6 42 ** ** 18");
  });

  it("leaves a short, already-compact number untouched", () => {
    expect(maskPhone("0477321840")).toBe("0477321840");
  });
});

describe("formatSecurityLabel", () => {
  it("states when the password was last changed, in Paris time", () => {
    expect(formatSecurityLabel("2026-10-12T09:30:00Z")).toBe("Mot de passe modifié le 12 octobre 2026");
    expect(formatSecurityLabel("2026-10-11T22:30:00Z")).toBe("Mot de passe modifié le 12 octobre 2026");
  });

  it("never claims a change that didn't happen", () => {
    expect(formatSecurityLabel(null)).toBe("Mot de passe défini à l'inscription");
  });
});
