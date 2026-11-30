import { config } from "dotenv";

// Same root .env as src/main.ts — must run before any test file imports
// @42markets/db (which reads DATABASE_URL at import time).
config({ path: new URL("../../../.env", import.meta.url) });
