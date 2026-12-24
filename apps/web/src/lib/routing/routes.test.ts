import { describe, expect, it } from "vitest";

import { buildLoginUrl, isProtectedRoute, isPublicRoute, resolveCallbackUrl, routes } from "./routes";

describe("routes", () => {
  it("identifies protected routes and their nested paths", () => {
    expect(isProtectedRoute(routes.main.profile)).toBe(true);
    expect(isProtectedRoute(routes.main.root)).toBe(true);
    expect(isProtectedRoute(routes.auth.login)).toBe(false);
  });

  it("carves out the global Bons Plans and search pages as public despite being nested under /main", () => {
    expect(isProtectedRoute(routes.main.bonsPlans)).toBe(false);
    expect(isProtectedRoute(routes.main.search)).toBe(false);
    expect(isProtectedRoute(routes.main.notifications)).toBe(true);
    expect(isProtectedRoute(routes.main.favorites)).toBe(true);
  });

  it("keeps the waitlist's e-mailed links public (no account needed)", () => {
    expect(isProtectedRoute(`${routes.main.waitlistConfirm}?token=abc`.split("?")[0])).toBe(false);
    expect(isProtectedRoute(routes.main.waitlistUnsubscribe)).toBe(false);
    expect(isProtectedRoute(routes.main.newsletterConfirm)).toBe(false);
    expect(isProtectedRoute(routes.main.newsletterUnsubscribe)).toBe(false);
  });

  it("carves out Page P (fiche produit) as public despite its dynamic segments", () => {
    expect(isProtectedRoute(routes.main.epicerieProduit("loirivoire", "riz-region-mediterraneenne"))).toBe(false);
  });

  it("carves out the store detail page and its real catalog (rayons) as public, for the 7-page mission's discovery funnel", () => {
    expect(isProtectedRoute(routes.main.epicerieDetail("loirivoire"))).toBe(false);
    expect(isProtectedRoute(routes.main.epicerieRayons("loirivoire"))).toBe(false);
    expect(isProtectedRoute(routes.main.epicerieRayon("loirivoire", "feculents"))).toBe(false);
    // Reached from public pages ("Voir tout" on Bons plans): public too.
    expect(isProtectedRoute(routes.main.epicerieBonsPlans("loirivoire"))).toBe(false);
    // Nothing else nested under a shop opens up.
    expect(isProtectedRoute("/main/epiceries/loirivoire/bons-plans/x")).toBe(true);
  });

  it("serves the 404 straight away (no sign-in first) for a disabled feature and a bare prefix section", () => {
    expect(isProtectedRoute(routes.main.preorders)).toBe(false);
    expect(isProtectedRoute("/main/commercants")).toBe(false);
    expect(isProtectedRoute("/main/commercants/")).toBe(false);
    // Real pages around them keep their rules.
    expect(isProtectedRoute(routes.main.profile)).toBe(true);
  });

  it("carves out the new marketing/support pages (About, Contact, Commerçants, legal) as public", () => {
    expect(isProtectedRoute(routes.main.about)).toBe(false);
    expect(isProtectedRoute(routes.main.contact)).toBe(false);
    expect(isProtectedRoute(routes.main.recommendStore)).toBe(false);
    expect(isProtectedRoute(routes.main.support)).toBe(false);
    expect(isProtectedRoute(routes.main.merchantOnboarding)).toBe(false);
    expect(isProtectedRoute(routes.main.epiceries)).toBe(false);
    expect(isProtectedRoute(routes.main.legalNotice)).toBe(false);
    expect(isProtectedRoute(routes.main.privacyPolicy)).toBe(false);
    expect(isProtectedRoute(routes.main.termsOfSale)).toBe(false);
    expect(isProtectedRoute(routes.main.cookiePolicy)).toBe(false);
    expect(isProtectedRoute(routes.main.mediation)).toBe(false);
    expect(isProtectedRoute(routes.main.foodInformation)).toBe(false);
    expect(isProtectedRoute(routes.main.sellerTerms)).toBe(false);
  });

  it("carves out the home page and the cart as public, but not the checkout nested under the cart", () => {
    expect(isProtectedRoute(routes.main.home)).toBe(false);
    expect(isProtectedRoute(routes.main.cart)).toBe(false);
    expect(isProtectedRoute(`${routes.main.cart}/`)).toBe(false);
    expect(isProtectedRoute(routes.main.checkout)).toBe(true);
    expect(isProtectedRoute(routes.main.orders)).toBe(true);
  });

  it("identifies public routes", () => {
    expect(isPublicRoute(routes.auth.login)).toBe(true);
    expect(isPublicRoute(routes.home)).toBe(true);
    expect(isPublicRoute(routes.main.home)).toBe(false);
  });

  it("builds a login URL with an encoded callback", () => {
    expect(buildLoginUrl(routes.main.profile)).toBe(
      `${routes.auth.login}?callbackUrl=%2Fmain%2Fprofile`
    );
  });

  it("falls back to the bare login page without a callback", () => {
    expect(buildLoginUrl()).toBe(routes.auth.login);
  });

  it("resolves a safe, same-site callback URL", () => {
    expect(resolveCallbackUrl("/main/settings")).toBe("/main/settings");
  });

  it("rejects protocol-relative and absolute URLs to avoid open redirects", () => {
    expect(resolveCallbackUrl("//evil.example.com")).toBe(routes.main.home);
    expect(resolveCallbackUrl("https://evil.example.com")).toBe(routes.main.home);
    expect(resolveCallbackUrl(undefined)).toBe(routes.main.home);
  });

  it.each([
    "/\\evil.example.com",
    "/\\/evil.example.com",
    "/\t/evil.example.com",
    "/\n/evil.example.com",
    "/ /evil.example.com",
    "/\u0000/evil.example.com",
    "%2F%5Cevil.example.com",
    "%2F%2Fevil.example.com",
    "///evil.example.com",
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "data:text/html,x",
    "evil.example.com",
    "https:/evil.example.com",
  ])("rejects the open-redirect payload %j", (payload) => {
    expect(resolveCallbackUrl(payload)).toBe(routes.main.home);
  });

  it("rejects the same payloads once URL-decoded (as Next hands them over)", () => {
    expect(resolveCallbackUrl(decodeURIComponent("%2F%5Cevil.example.com"))).toBe(routes.main.home);
    expect(resolveCallbackUrl(decodeURIComponent("%2F%09%2Fevil.example.com"))).toBe(routes.main.home);
  });

  it("keeps legitimate paths with their query and hash", () => {
    expect(resolveCallbackUrl("/main/commandes/abc?tab=avis#avis")).toBe("/main/commandes/abc?tab=avis#avis");
    expect(resolveCallbackUrl("/main/recherche?q=atti%C3%A9k%C3%A9")).toBe("/main/recherche?q=atti%C3%A9k%C3%A9");
    expect(resolveCallbackUrl("/main/epiceries/loirivoire/bons-plans")).toBe("/main/epiceries/loirivoire/bons-plans");
    expect(resolveCallbackUrl("/")).toBe("/");
  });

  it("normalizes dot segments without leaving the site", () => {
    expect(resolveCallbackUrl("/main/../../evil")).toBe("/evil");
  });
});

describe("isProtectedRoute — public discovery pages and dead links", () => {
  it("opens the new arrivals to visitors", () => {
    expect(isProtectedRoute(routes.main.newArrivals)).toBe(false);
  });

  it("lets an unknown /main address reach the 404 page instead of the sign-in", () => {
    expect(isProtectedRoute("/main/page-qui-n-existe-pas")).toBe(false);
    expect(isProtectedRoute("/main/page-qui-n-existe-pas/x")).toBe(false);
  });

  it("keeps the real customer pages protected", () => {
    for (const path of [routes.main.orders, routes.main.profile, routes.main.favorites, routes.main.checkout, routes.main.invitation("abc"), routes.main.orderDetail("o1")]) {
      expect(isProtectedRoute(path)).toBe(true);
    }
  });
});
