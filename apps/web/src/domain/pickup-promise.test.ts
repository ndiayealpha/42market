import { PICKUP_RULES } from "@42markets/contracts";
import { describe, expect, it } from "vitest";

import { EXPRESS_LABEL, FREE_PICKUP_LABEL, PICKUP_SLOTS_LABEL } from "./pickup-promise";

describe("pickup promises", () => {
  it("are written from the rules the checkout enforces", () => {
    expect(EXPRESS_LABEL).toBe(`Express en ${PICKUP_RULES.expressReadyMinutes} min`);
    expect(PICKUP_SLOTS_LABEL).toBe(`Créneaux dès ${PICKUP_RULES.leadMinutes} min · express en ${PICKUP_RULES.expressReadyMinutes} min`);
    expect(FREE_PICKUP_LABEL).toContain("Retrait gratuit");
  });

  it("never promise a delay the rules don't back", () => {
    for (const label of [EXPRESS_LABEL, PICKUP_SLOTS_LABEL, FREE_PICKUP_LABEL]) expect(label).not.toMatch(/2 ?h|30 min|garanti/);
  });
});
