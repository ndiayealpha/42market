import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans, Geist_Mono } from "next/font/google";
import "../src/styles/globals.scss";

import {
  APP_BACKGROUND_COLOR,
  APP_DESCRIPTION,
  APP_NAME,
} from "@/src/lib/app-identity";
import { SITE_URL } from "@/src/lib/seo/site-url";
import { AuthApiProvider, SessionProvider } from "@/src/features/auth";
import { defaultAuthClient, getCurrentUser } from "@/src/features/auth/server";
import { getPlatformRules } from "@/src/lib/platform-rules.server";
import { PlatformRulesProvider } from "@/src/providers/platform-rules-provider";
import { QueryProvider } from "@/src/providers/query-provider";
import { ToastProvider } from "@/src/providers/toast-provider";

// A1 (2026-11-17 UAT): DM Sans for body/buttons/inputs, Bricolage Grotesque for every h1.
const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const bricolageGrotesque = Bricolage_Grotesque({
  variable: "--font-bricolage-grotesque",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Pages set their own "… | 42 Markets" title; this is the fallback. The manifest
// link comes from app/manifest.ts; `appleWebApp` + the touch icon are what
// iPhone/iPad use once the site is added to the home screen. The favicon and
// the touch icon are app/icon.png and app/apple-icon.png (generated from public/logo-mark.svg).
export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: APP_NAME,
  description: APP_DESCRIPTION,
  // Share previews (WhatsApp, Facebook…): app/opengraph-image.tsx is the picture; no `openGraph` here, or its
  // title would override every page's own (they fall back to the page's <title> and description).
  applicationName: APP_NAME,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: APP_BACKGROUND_COLOR,
  // The site is light-only: tells the browser not to darken it in dark mode.
  colorScheme: "only light",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [user, platformRules] = await Promise.all([
    getCurrentUser(),
    getPlatformRules(),
  ]);

  return (
    <html
      lang="fr"
      className={`${dmSans.variable} ${bricolageGrotesque.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-screen flex flex-col">
        <QueryProvider>
          <PlatformRulesProvider rules={platformRules}>
            <ToastProvider>
              <AuthApiProvider>
                <SessionProvider
                  initialUser={user}
                  authClient={defaultAuthClient}
                >
                  {children}
                </SessionProvider>
              </AuthApiProvider>
            </ToastProvider>
          </PlatformRulesProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
