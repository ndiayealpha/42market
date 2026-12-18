import type { MetadataRoute } from "next";

import { isSiteRestricted } from "@/src/features/site-access/site-access.server";
import { SITE_URL } from "@/src/lib/seo/site-url";

// Read on every request: the admin "Accès restreint" switch decides it.
export const dynamic = "force-dynamic";

/**
 * Search engines index the public catalog and editorial pages, never the
 * customer, merchant or admin spaces. While the site is in restricted
 * access, nothing is indexed.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (await isSiteRestricted()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/auth/", "/commercant", "/acces-restreint", "/main/panier", "/main/commandes", "/main/profile", "/main/settings", "/main/favoris", "/main/notifications", "/main/securite", "/main/invitations"],
    },
    sitemap: new URL("/sitemap.xml", SITE_URL).toString(),
  };
}
