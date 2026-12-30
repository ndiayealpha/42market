import { describe, expect, it } from "vitest";

import { confirmsEmail, deletionBlocker } from "./account-deletion";

describe("deletionBlocker", () => {
  it("lets a customer or a shop's staff be deleted", () => {
    expect(deletionBlocker({ role: "CUSTOMER", shops: [] })).toBeNull();
    expect(deletionBlocker({ role: "CUSTOMER", shops: [{ id: "s1", name: "Soleil", role: "MEMBER" }] })).toBeNull();
  });

  it("blocks administrators and shop owners", () => {
    expect(deletionBlocker({ role: "ADMIN", shops: [] })).toContain("administrateur");
    expect(deletionBlocker({ role: "CUSTOMER", shops: [{ id: "s1", name: "Soleil", role: "OWNER" }] })).toContain("« Soleil »");
  });
});

describe("confirmsEmail", () => {
  it("needs the whole address, ignoring case and surrounding spaces", () => {
    expect(confirmsEmail(" Awa@Example.fr ", "awa@example.fr")).toBe(true);
    expect(confirmsEmail("awa@example", "awa@example.fr")).toBe(false);
    expect(confirmsEmail("", "awa@example.fr")).toBe(false);
  });
});
