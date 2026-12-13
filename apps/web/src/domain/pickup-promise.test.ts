import { DEFAULT_PLATFORM_RULES } from "@42markets/contracts";
import { describe, expect, it } from "vitest";

import { expressLabel, freePickupLabel, pickupSlotsLabel } from "./pickup-promise";

describe("pickup promises", () => {
  it("are written from the rules the checkout enforces", () => {
    expect(expressLabel(DEFAULT_PLATFORM_RULES)).toBe("Express en 15 min");
    expect(pickupSlotsLabel(DEFAULT_PLATFORM_RULES)).toBe("Créneaux dès 20 min · express en 15 min");
    expect(freePickupLabel(DEFAULT_PLATFORM_RULES)).toContain("Retrait gratuit");
  });

  it("follow the rules the team edits", () => {
    const rules = { ...DEFAULT_PLATFORM_RULES, pickupLeadMinutes: 45, expressReadyMinutes: 25 };
    expect(expressLabel(rules)).toBe("Express en 25 min");
    expect(pickupSlotsLabel(rules)).toBe("Créneaux dès 45 min · express en 25 min");
    expect(freePickupLabel(rules)).toContain("express en 25 min");
  });

  it("never promise a delay the rules don't back", () => {
    for (const label of [expressLabel, pickupSlotsLabel, freePickupLabel].map((build) => build(DEFAULT_PLATFORM_RULES))) expect(label).not.toMatch(/2 ?h|30 min|garanti/);
  });
});
