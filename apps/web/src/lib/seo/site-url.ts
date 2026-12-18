/**
 * The site's public address, for what leaves the site with an absolute URL:
 * share previews (Open Graph), canonical links, robots.txt and the sitemap.
 * Production sets `SITE_URL` (docker-compose.prod.yml: https://${DOMAIN}).
 */
export const SITE_URL = new URL(process.env.SITE_URL ?? "http://localhost:3000");
