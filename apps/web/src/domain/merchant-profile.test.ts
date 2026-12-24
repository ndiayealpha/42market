import { describe, expect, it } from "vitest";

import {
  addressUpdateMessage,
  buildProfileMapUrls,
  formatFullAddress,
  getOpeningStatus,
  validateWeeklyHours,
  type WeeklyHours,
} from "./merchant-profile";

// 2026-11-21 is a Saturday; Paris is UTC+1 in November.
const WEEK: WeeklyHours = {
  mon: { open: "08:30", close: "20:30" },
  fri: { open: "08:30", close: "21:00" },
  sat: { open: "09:00", close: "20:00" },
};

describe("getOpeningStatus", () => {
  it("reports open with today's closing time when now falls inside today's window", () => {
    expect(getOpeningStatus(WEEK, new Date("2026-11-21T16:05:00Z"))).toEqual({
      isOpen: true,
      label: "Ouvert jusqu'à 20h00",
    });
  });

  it("reports today's opening time before the shop opens", () => {
    expect(getOpeningStatus(WEEK, new Date("2026-11-21T07:00:00Z"))).toEqual({
      isOpen: false,
      label: "Fermé · ouvre à 09h00",
    });
  });

  it("names the next open day after closing (skipping closed days)", () => {
    // Saturday 23:30 → Sunday closed → Monday.
    expect(getOpeningStatus(WEEK, new Date("2026-11-21T22:30:00Z"))).toEqual({
      isOpen: false,
      label: "Fermé · ouvre lundi à 08h30",
    });
  });

  it("says « demain » when the next open day is tomorrow", () => {
    // Thursday (closed) 22:00 Paris → Friday.
    expect(getOpeningStatus(WEEK, new Date("2026-11-19T21:00:00Z"))).toEqual({
      isOpen: false,
      label: "Fermé · ouvre demain à 08h30",
    });
  });

  it("returns null when the shop has no hours at all", () => {
    expect(getOpeningStatus({}, new Date("2026-11-21T16:05:00Z"))).toBeNull();
  });
});

describe("validateWeeklyHours", () => {
  it("accepts a valid table and ignores closed days", () => {
    expect(validateWeeklyHours(WEEK)).toBeNull();
  });

  it("names the day that closes before it opens", () => {
    expect(
      validateWeeklyHours({ ...WEEK, tue: { open: "19:00", close: "09:00" } }),
    ).toBe("Mardi : l'heure de fermeture doit suivre l'ouverture.");
  });

  it("asks for both times", () => {
    expect(validateWeeklyHours({ wed: { open: "09:00", close: "" } })).toBe(
      "Mercredi : indiquez l'heure d'ouverture et de fermeture.",
    );
  });
});

describe("address helpers", () => {
  const address = {
    street: "18 Rue Gambetta",
    postalCode: "42000",
    city: "Saint-Étienne",
  };

  it("joins the full address, dropping empty parts", () => {
    expect(formatFullAddress(address)).toBe(
      "18 Rue Gambetta, 42000 Saint-Étienne",
    );
    expect(formatFullAddress({ ...address, street: "" })).toBe(
      "42000 Saint-Étienne",
    );
  });

  it("geocodes the map embed and the directions link from that same address", () => {
    const { embedUrl, directionsUrl } = buildProfileMapUrls(address);
    const query = encodeURIComponent("18 Rue Gambetta, 42000 Saint-Étienne");
    expect(embedUrl).toBe(
      `https://maps.google.com/maps?q=${query}&output=embed`,
    );
    expect(directionsUrl).toBe(
      `https://www.google.com/maps/search/?api=1&query=${query}`,
    );
  });
});

describe("addressUpdateMessage", () => {
  it("confirms a same-postal-code move placed on the map", () => {
    expect(addressUpdateMessage("located")).toEqual({
      message: expect.stringContaining("la carte est à jour") as string,
      tone: "success",
    });
  });

  it("warns when the new address couldn't be placed (the map position didn't change)", () => {
    const { message, tone } = addressUpdateMessage("not-located");
    expect(tone).toBe("info");
    expect(message).toContain("n'a pas changé");
  });

  it("explains that another postal code waits for the team", () => {
    const { message, tone } = addressUpdateMessage("pending-review");
    expect(tone).toBe("info");
    expect(message).toContain("validation");
  });

  it("keeps the plain confirmation otherwise", () => {
    expect(addressUpdateMessage("unchanged")).toEqual({
      message: "Profil enregistré.",
      tone: "success",
    });
    expect(addressUpdateMessage("saved")).toEqual({
      message: "Profil enregistré.",
      tone: "success",
    });
  });
});
