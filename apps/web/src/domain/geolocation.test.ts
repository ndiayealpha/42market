import { describe, expect, it } from "vitest";

import { distanceFromUser } from "./geolocation";

describe("distanceFromUser", () => {
  const store = { latitude: 45.4397, longitude: 4.3872 };

  it("measures from the visitor's real position", () => {
    expect(distanceFromUser({ latitude: 45.4487, longitude: 4.3872 }, store)).toBeGreaterThan(990);
    expect(distanceFromUser({ latitude: 45.4487, longitude: 4.3872 }, store)).toBeLessThan(1010);
  });

  it("gives no distance when either position is unknown — never 0 or a guess", () => {
    expect(distanceFromUser(null, store)).toBeNull();
    expect(distanceFromUser({ latitude: 45, longitude: 4 }, null)).toBeNull();
    expect(distanceFromUser(undefined, undefined)).toBeNull();
  });
});
