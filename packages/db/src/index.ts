export { prisma } from "./client.js";
// client.ts already re-exports `$Enums`/`UserRole` etc. from ./enums.js.
export * from "../generated/prisma/client.js";
