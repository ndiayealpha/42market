// Shared flat ESLint config for plain TypeScript packages (apps/api, apps/worker,
// packages/db, packages/contracts). apps/web keeps its own Next.js-specific
// config (eslint-config-next already bundles an equivalent TS ruleset) and does
// not extend this — see apps/web/eslint.config.mjs.
import js from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

export const baseConfig = tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  eslintConfigPrettier,
  {
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    ignores: ["dist/**", "node_modules/**", "coverage/**"],
  }
);
