import { CommunesService } from "../src/geo/communes.service.js";

describe("CommunesService", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  function stubFetch(body: unknown, ok = true) {
    const urls: string[] = [];
    globalThis.fetch = (async (url: string) => {
      urls.push(url);
      return { ok, status: ok ? 200 : 503, json: async () => body };
    }) as unknown as typeof fetch;
    return urls;
  }

  it("looks communes up by postal code, sorted codes, cached", async () => {
    const urls = stubFetch([{ nom: "Saint-Étienne", codesPostaux: ["42100", "42000", "42230"] }, { nom: "Sans code", codesPostaux: [] }]);
    const service = new CommunesService();
    expect(await service.search({ postalCode: "42000" })).toEqual([{ name: "Saint-Étienne", postalCodes: ["42000", "42100", "42230"] }]);
    await service.search({ postalCode: "42000" });
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain("codePostal=42000");
  });

  it("searches by name, biggest towns first", async () => {
    const urls = stubFetch([{ nom: "Saint-Étienne", codesPostaux: ["42000"] }]);
    await new CommunesService().search({ name: "Saint-Et" });
    expect(urls[0]).toMatch(/nom=Saint-Et.*boost=population/);
  });

  it("says so when the service is down", async () => {
    stubFetch({}, false);
    expect(await new CommunesService().search({ postalCode: "42000" })).toBeNull();
  });
});
