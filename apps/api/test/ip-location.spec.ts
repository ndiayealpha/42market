import type { CityResponse, Reader } from "maxmind";

import type { CommunesService } from "../src/geo/communes.service.js";
import { IpLocationService } from "../src/geo/ip-location.service.js";

const RECORDS: Record<string, Partial<CityResponse>> = {
  "90.112.10.10": { country: { iso_code: "FR" } as CityResponse["country"], location: { latitude: 45.764, longitude: 4.83566 } as CityResponse["location"] },
  "8.8.8.8": { country: { iso_code: "US" } as CityResponse["country"], location: { latitude: 37.4, longitude: -122 } as CityResponse["location"] },
  // Réunion: French, but outside the area the app serves.
  "102.35.0.1": { country: { iso_code: "FR" } as CityResponse["country"], location: { latitude: -21.1, longitude: 55.5 } as CityResponse["location"] },
};

function service(communeFound = true) {
  const points: Array<{ latitude: number; longitude: number }> = [];
  const communes = {
    findAt: async (point: { latitude: number; longitude: number }) => {
      points.push(point);
      return communeFound ? { name: "Lyon", postalCodes: ["69001", "69002"], center: { latitude: 45.758, longitude: 4.835 } } : null;
    },
  } as unknown as CommunesService;
  const located = new IpLocationService(communes);
  const reader = { get: (ip: string) => RECORDS[ip] ?? null } as unknown as Reader<CityResponse>;
  // The real reader opens the downloaded database file; tests use an in-memory one.
  (located as unknown as { reader: Promise<Reader<CityResponse>> }).reader = Promise.resolve(reader);
  return { located, points };
}

describe("IpLocationService", () => {
  it("turns a French IP into its commune, centered on the town", async () => {
    const { located, points } = service();
    expect(await located.locate("::ffff:90.112.10.10")).toEqual({ label: "Lyon (69001)", city: "Lyon", postalCode: "69001", latitude: 45.758, longitude: 4.835 });
    expect(points).toEqual([{ latitude: 45.764, longitude: 4.83566 }]);
  });

  it("stays silent when unsure: foreign, overseas, private or unknown IPs, or no commune", async () => {
    const { located } = service();
    expect(await located.locate("8.8.8.8")).toBeNull();
    expect(await located.locate("102.35.0.1")).toBeNull();
    expect(await located.locate("127.0.0.1")).toBeNull();
    expect(await located.locate(undefined)).toBeNull();
    expect(await located.locate("not-an-ip")).toBeNull();
    expect(await service(false).located.locate("90.112.10.10")).toBeNull();
  });

  it("works without a database (the site then opens on its default place)", async () => {
    process.env.GEOIP_DB_PATH = "/nonexistent/dbip.mmdb";
    try {
      const located = new IpLocationService({} as CommunesService);
      expect(await located.locate("90.112.10.10")).toBeNull();
    } finally {
      delete process.env.GEOIP_DB_PATH;
    }
  });
});
