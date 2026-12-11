import { z } from "zod";

/** Shared shape for `GET /health` on `apps/api` and `apps/worker` (worker exposes no HTTP, but reuses the schema for its own internal readiness check). */
export const healthResponseSchema = z.object({
  status: z.enum(["ok", "error"]),
  checks: z.object({
    postgres: z.enum(["ok", "error"]),
    redis: z.enum(["ok", "error"]),
  }),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
