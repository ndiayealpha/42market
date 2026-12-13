import { config } from "dotenv";

// Same root .env as src/main.ts — must run before any test file imports
// @42markets/db (which reads DATABASE_URL at import time).
config({ path: new URL("../../../.env", import.meta.url) });

// Tests never talk to the real Stripe, whatever keys the developer's .env
// holds: suites that need payments inject a fake PaymentGateway.
delete process.env.STRIPE_SECRET_KEY;
delete process.env.STRIPE_WEBHOOK_SECRET;
// Same for Google sign-in: suites that need it inject a fake GoogleOAuthClient.
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.GOOGLE_CLIENT_SECRET;

// auth.e2e-spec.ts exercises login/register/forgot-password many times in a
// few seconds — well over the real per-route rate limits, which are
// orthogonal to what that suite verifies. Overriding the ThrottlerGuard
// provider in the testing module turned out not to reliably disable NestJS's
// global APP_GUARD binding, so the limits themselves are read from this env
// var instead (see auth.controller.ts's `throttleLimit` helper) — set only
// for the test process, real request handling is unaffected.
process.env.AUTH_THROTTLE_TEST_OVERRIDE_LIMIT = "1000";

// This suite exercises the full register → verify → login gate, regardless
// of whatever AUTH_REQUIRE_EMAIL_VERIFICATION a developer's local .env sets
// for their own convenience (see auth.service.ts) — tests must stay
// deterministic across machines/CI, not depend on that.
process.env.AUTH_REQUIRE_EMAIL_VERIFICATION = "true";

// Uploads go to a throwaway directory, never the developer's own `.data/uploads`.
const { mkdtempSync } = await import("node:fs");
const { tmpdir } = await import("node:os");
const { join } = await import("node:path");
process.env.STORAGE_DRIVER = "local";
process.env.STORAGE_LOCAL_DIR = mkdtempSync(join(tmpdir(), "42markets-uploads-"));
