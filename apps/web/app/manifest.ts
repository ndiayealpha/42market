import type { MetadataRoute } from "next";

import { APP_BACKGROUND_COLOR, APP_DESCRIPTION, APP_NAME } from "@/src/lib/app-identity";

/**
 * The web app manifest (served at /manifest.webmanifest): lets browsers
 * install 42 Markets as an app, and is what iPhone/iPad need before they
 * allow web push (iOS 16.4+, only once added to the home screen and opened
 * from its icon). Icons are generated from public/logo-mark.svg.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: APP_NAME,
    short_name: APP_NAME,
    description: APP_DESCRIPTION,
    lang: "fr",
    dir: "ltr",
    start_url: "/main/home",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: APP_BACKGROUND_COLOR,
    theme_color: APP_BACKGROUND_COLOR,
    categories: ["food", "shopping"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
