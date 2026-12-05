import path from "node:path";

/**
 * Pre-commit (Husky → lint-staged): ESLint --fix on staged files, run by each
 * package's OWN ESLint from its own directory — apps/web is on ESLint 9
 * (eslint-config-next / eslint-plugin-react don't support 10), the others on
 * the root's ESLint 10. Files outside a linted package are left alone.
 *
 * Prettier is not run here on purpose: most of the codebase predates any
 * formatting pass, so formatting on commit would bury each change under
 * unrelated reformatting. Run it as its own commit when wanted.
 */
const LINTED_PACKAGES = ["apps/api", "apps/web", "apps/worker", "packages/contracts", "packages/db"];

const quote = (file) => `"${file.replaceAll('"', '\\"')}"`;

export default {
  "*.{ts,tsx,js,jsx,mjs}": (files) => {
    const root = process.cwd();
    const byPackage = new Map();
    for (const file of files) {
      const relative = path.relative(root, file);
      const pkg = LINTED_PACKAGES.find((dir) => relative.startsWith(`${dir}/`));
      if (!pkg) continue;
      byPackage.set(pkg, [...(byPackage.get(pkg) ?? []), path.relative(pkg, relative)]);
    }
    return [...byPackage].map(([pkg, pkgFiles]) => `pnpm --dir ${pkg} exec eslint --fix --no-warn-ignored ${pkgFiles.map(quote).join(" ")}`);
  },
};
