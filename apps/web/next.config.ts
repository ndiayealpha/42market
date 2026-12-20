import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Production image (docker/web/Dockerfile): a self-contained server.js with
  // only the files it needs, traced from the monorepo root (workspace packages).
  output: "standalone",
  outputFileTracingRoot: fileURLToPath(new URL("../../", import.meta.url)),
  images: {
    // AVIF first (~20-30 % lighter than WebP), WebP for browsers without it.
    formats: ["image/avif", "image/webp"],
    // Widths a full-width image can be requested at. 750 and 3840 dropped:
    // 750 is within a step of 828, and nothing on the site is ever 3840 px wide.
    deviceSizes: [640, 828, 1080, 1200, 1920, 2048],
    // Widths for images smaller than the screen (cards, thumbnails): 192 fills
    // the gap between 128 and 256 for 2-column phone grids at 1x.
    imageSizes: [32, 48, 64, 96, 128, 192, 256, 384],
    // 75 by default; 60 for small thumbnails where it can't be seen.
    qualities: [60, 75],
    // The converted images are kept on a Docker volume (docker-compose.prod.yml):
    // bounded so it can never fill the disk — least recently used ones go first.
    maximumDiskCacheSize: 2 * 1024 * 1024 * 1024,
    // minimumCacheTTL stays at its default on purpose: /media/* already sends
    // `max-age=31536000, immutable`, which Next uses as is, while files in
    // public/ (which can change on a deploy) keep the short default.
  },
  async headers() {
    return [
      {
        // The web push service worker (public/sw.js): never cached, so a new
        // version takes effect at once; same-origin scripts only.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
