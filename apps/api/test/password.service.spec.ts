import { PasswordService } from "../src/auth/password.service.js";

describe("PasswordService", () => {
  const service = new PasswordService();

  it("hashes a password into an argon2id digest", async () => {
    const hash = await service.hash("Password123!");
    expect(hash).toMatch(/^\$argon2id\$/);
  });

  it("verifies a matching password against its hash", async () => {
    const hash = await service.hash("Password123!");
    await expect(service.verify(hash, "Password123!")).resolves.toBe(true);
  });

  it("rejects a non-matching password", async () => {
    const hash = await service.hash("Password123!");
    await expect(service.verify(hash, "WrongPassword456!")).resolves.toBe(false);
  });

  it("rejects a malformed hash instead of throwing", async () => {
    await expect(service.verify("not-a-real-hash", "Password123!")).resolves.toBe(false);
  });
});
