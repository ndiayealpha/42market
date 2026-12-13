import { describe, expect, it } from "vitest";

import { webmailFor } from "./CheckEmailPage";

describe("webmailFor", () => {
  it.each([
    ["marie@gmail.com", "Ouvrir Gmail"],
    ["marie@hotmail.fr", "Ouvrir Outlook"],
    ["marie@outlook.com", "Ouvrir Outlook"],
    ["marie@yahoo.fr", "Ouvrir Yahoo Mail"],
    ["marie@orange.fr", "Ouvrir Mail Orange"],
    ["marie@ICLOUD.com", "Ouvrir iCloud Mail"],
  ])("%s → %s", (email, label) => {
    expect(webmailFor(email)?.label).toBe(label);
  });

  it("offers no shortcut for other providers (never a guessed URL)", () => {
    expect(webmailFor("marie@spvie.example")).toBeNull();
    expect(webmailFor("not-an-email")).toBeNull();
  });
});
