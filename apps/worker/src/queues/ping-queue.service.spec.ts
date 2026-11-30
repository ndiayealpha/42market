import { redisConnection } from "./ping-queue.service.js";

describe("redisConnection", () => {
  const originalRedisUrl = process.env.REDIS_URL;

  afterEach(() => {
    process.env.REDIS_URL = originalRedisUrl;
  });

  it("parses host and port from REDIS_URL", () => {
    process.env.REDIS_URL = "redis://redis:6380";
    expect(redisConnection()).toEqual({ host: "redis", port: 6380 });
  });

  it("falls back to the default port when REDIS_URL has none", () => {
    process.env.REDIS_URL = "redis://redis";
    expect(redisConnection()).toEqual({ host: "redis", port: 6379 });
  });
});
