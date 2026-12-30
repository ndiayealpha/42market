import { FEATURE_FLAGS } from "@/src/config/feature-flags";

/**
 * Single source of truth for every route in the app. Import `routes`
 * instead of writing path strings, so a path only ever changes here.
 */
export const routes = {
  home: "/",
  /** Sign-in gate shown to everyone but signed-in admins while "Accès restreint" is on (admin settings). */
  restrictedAccess: "/acces-restreint",
  auth: {
    login: "/auth",
    createAccount: "/auth/create-account",
    onboarding: "/auth/onboarding",
    forgotPassword: "/auth/forgot-password",
    resetPassword: "/auth/reset-password",
    verifyEmail: "/auth/verify-email",
    /** Route handler starting "Continuer avec Google" (not a page). */
    googleStart: (callbackUrl?: string | null) =>
      callbackUrl ? `/api/auth/oauth/google/start?${new URLSearchParams({ callbackUrl }).toString()}` : "/api/auth/oauth/google/start",
  },
  main: {
    root: "/main",
    home: "/main/home",
    profile: "/main/profile",
    /** "Modifier mon profil" (name, phone, newsletter). */
    profileEdit: "/main/profile/modifier",
    favorites: "/main/favoris",
    /** Group preorders — hidden behind FEATURE_FLAGS.precommandesEnabled until a real reservation flow exists. */
    preorders: "/main/precommandes",
    /** A team invitation link (merchant staff); the page itself requires a session. */
    invitation: (token: string) => `/main/invitations/${encodeURIComponent(token)}`,
    orders: "/main/commandes",
    /** Alias for `contact` — was the app's one placeholder for every unbuilt "nous contacter" flow (checkout help, order tracking, recipe review/proposal, find-a-store, ...), pointing at a route with no page and a 404 on click. Now resolves to the real Contact page built for this mission instead of staying a second dead string. */
    support: "/main/contact",
    security: "/main/securite",
    settings: "/main/settings",
    search: "/main/recherche",
    recipes: "/main/recettes",
    /** Fiche recette (Page G) — mirrors `epicerieProduit`'s "nested under the listing" pattern. */
    recipeDetail: (slug: string) => `/main/recettes/${slug}`,
    /** Carnet du Terroir hub (Page A) — the editorial/blog landing page. */
    carnet: "/main/carnet-du-terroir",
    /** One dynamic route for every article kind (recette/guide/portrait/anti-gaspi) — the `kind` field on `Article` tells the page which layout pieces to render, not a route per kind. */
    carnetArticle: (slug: string) => `/main/carnet-du-terroir/${slug}`,
    cart: "/main/panier",
    epiceries: "/main/epiceries",
    /** First dynamic route in the app — a function, not a string, since the segment varies per store. */
    epicerieDetail: (slug: string) => `/main/epiceries/${slug}`,
    /** "Tous les rayons" — a `CatalogScope` template, not a page per aisle. */
    epicerieRayons: (slug: string) => `/main/epiceries/${slug}/rayons`,
    epicerieRayon: (slug: string, rayonSlug: string) => `/main/epiceries/${slug}/rayons/${rayonSlug}`,
    epicerieBonsPlans: (slug: string) => `/main/epiceries/${slug}/bons-plans`,
    /** Product detail (Page P) — nested under its store, matching the `epicerieRayon*` family. */
    epicerieProduit: (slug: string, produitSlug: string) => `/main/epiceries/${slug}/produits/${produitSlug}`,
    notifications: "/main/notifications",
    /** Protected, same as `epiceries` — no public-discovery exception needed unless asked for one. */
    newArrivals: "/main/nouveaux-arrivages",
    /** Global, cross-store promotions page — distinct from `epicerieBonsPlans`, which is scoped to one store. */
    bonsPlans: "/main/bons-plans",
    /** Marketing/onboarding content — public like `bonsPlans`, same reasoning (helps convert anonymous visitors). */
    howItWorks: "/main/comment-ca-marche",
    /** Support content, crawlable — public for the same reason as `howItWorks`. */
    faq: "/main/faq",
    /** Click & Collect checkout (Page K) — the step between the cart and order confirmation. */
    checkout: "/main/panier/retrait",
    /** Order confirmation + live tracking (Page S) — one route for both, the status varies. */
    orderDetail: (orderId: string) => `/main/commandes/${orderId}`,
    /** Manifeste Sam & Amadou — marketing content, public like `howItWorks`. */
    about: "/main/a-propos",
    /** Public contact form; accepts `?motif=` and `?epicerie=` to prefill from a deep link. */
    contact: "/main/contact",
    /** "Recommander une épicerie de quartier" — public form (no account needed), its own section so it never collides with an épicerie slug. */
    recommendStore: "/main/recommander-une-epicerie",
    /** The waitlist's e-mailed links (double opt-in, unsubscribe) — public, no account. */
    waitlist: "/main/liste-attente",
    waitlistConfirm: "/main/liste-attente/confirmer",
    waitlistUnsubscribe: "/main/liste-attente/desinscription",
    /** The newsletter's e-mailed links (double opt-in, unsubscribe) — public, no account. */
    newsletter: "/main/newsletter",
    newsletterConfirm: "/main/newsletter/confirmer",
    newsletterUnsubscribe: "/main/newsletter/desinscription",
    /** Landing + formulaire d'adhésion commerçant — replaces the generic `auth.createAccount` destination used until now by every "devenir commerçant" CTA. */
    merchantOnboarding: "/main/commercants/ouvrir-une-boutique",
    /** Legal pages linked from the footer and the sign-up forms (texts: src/features/legal/content, company identity: src/config/legal-entity.ts). */
    legalNotice: "/main/mentions-legales",
    privacyPolicy: "/main/politique-de-confidentialite",
    termsOfSale: "/main/cgv",
    cookiePolicy: "/main/gestion-des-cookies",
    /** Médiation de la consommation & droit de rétractation (formulaire type). */
    mediation: "/main/mediation-et-retractation",
    /** Informations alimentaires, allergènes (INCO) & traçabilité. */
    foodInformation: "/main/informations-alimentaires",
    /** Conditions générales vendeurs & charte partenaires. */
    sellerTerms: "/main/commercants/conditions-vendeurs",
  },
  /**
   * The merchant back-office — a distinct section from `/main` (its own
   * layout/nav, see `app/commercant/layout.tsx`), gated by `role` on top
   * of a normal session (see `verifyMerchantSession`).
   */
  commercant: {
    root: "/commercant",
    stocks: "/commercant/stocks",
    /** Fiche produit (edit) */
    stockDetail: (id: string) => `/commercant/stocks/${id}`,
    stockNew: "/commercant/stocks/nouveau",
    team: "/commercant/equipe",
    /** Customer reviews of the shop — read, and answer once (owner/manager). */
    reviews: "/commercant/avis",
    /** The "alerte dates courtes" anti-gaspi action screen for one stock item. */
    stockAntiGaspi: (id: string) => `/commercant/stocks/${id}/anti-gaspi`,
    /** Printable shop-window poster (A4/A5) + WhatsApp share for one product. */
    stockPoster: (id: string) => `/commercant/stocks/${id}/affiche`,
    orders: "/commercant/commandes",
    orderDetail: (id: string) => `/commercant/commandes/${id}`,
    /** The "À emballer" checklist + "Photo du colis" wizard for one order. */
    orderPacking: (id: string) => `/commercant/commandes/${id}/emballage`,
    /** The "Produits indisponibles" → "Motif du refus" → confirmation wizard. */
    orderRefusal: (id: string) => `/commercant/commandes/${id}/refus`,
    /** Pickup-code entry → handover check → confirmation, with this "prêt" order preselected. */
    orderPickup: (id: string) => `/commercant/commandes/${id}/retrait`,
    /** The same pickup flow, no order chosen yet ("Scanner un retrait"). */
    pickup: "/commercant/commandes/retrait",
    /** Printable receipt of a handed-over order. */
    orderReceipt: (id: string) => `/commercant/commandes/${id}/recu`,
    profile: "/commercant/profil",
    /** Card payments: the shop's Stripe Connect account (status, onboarding). */
    payouts: "/commercant/paiements",
    /** Route handler: a fresh Stripe onboarding link (Stripe's refresh URL), then a redirect to it. */
    payoutsOnboarding: "/commercant/versements/stripe",
  },
  /** The platform team's back-office — `role` ADMIN only (checked by apps/api on every call, and by `verifyAdminSession`). */
  admin: {
    root: "/admin",
    /** Shop directory (suspend / reactivate). */
    shops: "/admin/epiceries",
    /** Opening requests by status (KYC queue). */
    applications: "/admin/epiceries/demandes",
    application: (applicationId: string) => `/admin/epiceries/demandes/${applicationId}`,
    orders: "/admin/commandes",
    order: (orderId: string) => `/admin/commandes/${orderId}`,
    ordersCsv: "/api/admin/orders.csv",
    /** The whole database, one sheet per business table. */
    exportXlsx: "/api/admin/export.xlsx",
    /** Accounts (disable / enable) and the contact form's messages (`?vue=messages`). */
    customers: "/admin/clients",
    catalog: "/admin/catalogue",
    /** Bulk creation of global product sheets from a CSV / Excel file (+ photos). */
    catalogImport: "/admin/catalogue/import",
    catalogImportTemplate: "/api/admin/catalog/import/template.csv",
    catalogImportTemplateXlsx: "/api/admin/catalog/import/template.xlsx",
    /** The catalogue's "Base produits" tab. */
    catalogSheets: "/admin/catalogue?filtre=base",
    finances: "/admin/finances",
    settings: "/admin/parametres",
    messages: "/admin/clients?vue=messages",
    /** Review moderation (hide / publish again). */
    reviews: "/admin/avis",
    /** "Pas d'épicerie près de chez moi" requests, per postal code (+ CSV export). */
    waitlist: "/admin/liste-attente",
    waitlistCsv: "/api/admin/waitlist.csv",
    newsletter: "/admin/newsletter",
    newsletterCsv: "/api/admin/newsletter.csv",
    /** The home page's "Offres en cours & Arrivages" rail: settings and blocks. */
    homePromos: "/admin/accueil",
    kbis: (applicationId: string) => `/api/admin/applications/${applicationId}/kbis`,
  },
  api: {
    orderReceipt: (orderId: string) => `/api/orders/${orderId}/receipt`,
  },
} as const;

/** Routes reachable without a session. */
const PUBLIC_ROUTES: string[] = [
  routes.home,
  routes.auth.login,
  routes.auth.createAccount,
  routes.auth.onboarding,
  routes.auth.forgotPassword,
  routes.auth.resetPassword,
  routes.auth.verifyEmail,
];

/** Route prefixes that require a session; everything nested under them too. */
const PROTECTED_PREFIXES: string[] = [routes.main.root, routes.commercant.root, routes.admin.root];

/**
 * Routes nested under a protected prefix that are nonetheless public (rule
 * 7: "Bons plans par épiceries est publique"). Checked before
 * `PROTECTED_PREFIXES` so the `/main` proxy guard (see `proxy.ts` at the
 * repo root) doesn't redirect anonymous visitors away from it.
 */
/**
 * `routes.main.search` (Page R) joins the same exception as `bonsPlans` for
 * the same reason: `proxy.ts` would otherwise redirect anonymous visitors
 * to login before the page ever renders, and both pages are public by
 * design.
 */
const PROTECTED_EXCEPTIONS: string[] = [
  routes.main.bonsPlans,
  routes.main.newArrivals,
  routes.main.search,
  routes.main.howItWorks,
  routes.main.faq,
  routes.main.recipes,
  routes.main.carnet,
  routes.main.about,
  routes.main.contact,
  routes.main.recommendStore,
  routes.main.waitlist,
  routes.main.newsletter,
  routes.main.merchantOnboarding,
  routes.main.legalNotice,
  routes.main.privacyPolicy,
  routes.main.termsOfSale,
  routes.main.cookiePolicy,
  routes.main.mediation,
  routes.main.foodInformation,
  routes.main.sellerTerms,
];

/**
 * Pattern-based exceptions, for routes with dynamic segments that are
 * nonetheless public — Page P (fiche produit) is public per spec, same
 * "accessible sans session" rule as `epicerieBonsPlans`, but its segments
 * (store slug, product slug) vary, so a literal `PROTECTED_EXCEPTIONS`
 * entry can't express it. Recipe details and Carnet articles join the same
 * exception for the same discovery/SEO reasoning.
 */
const PROTECTED_EXCEPTION_PATTERNS: RegExp[] = [
  /**
   * The home page and the cart — public so a visitor can discover shops and
   * fill a cart before having an account. Exact matches only: the checkout
   * nested under the cart (`/main/panier/retrait`) keeps requiring a session.
   */
  /^\/main\/home\/?$/,
  /^\/main\/panier\/?$/,
  /^\/main\/epiceries\/[^/]+\/produits\/[^/]+\/?$/,
  /^\/main\/recettes\/[^/]+\/?$/,
  /^\/main\/carnet-du-terroir\/[^/]+\/?$/,
  /** `epicerieDetail` itself. */
  /^\/main\/epiceries\/[^/]+\/?$/,
  /** `epicerieBonsPlans` — reached from public pages ("Voir tout" on Bons plans, the shop's menu); it only reads public catalog data. */
  /^\/main\/epiceries\/[^/]+\/bons-plans\/?$/,
  /** The real catalog grid + kit recette (`/rayons` and `/rayons/:rayon`) — the mission's Page 5 "add to cart from the catalog" journey needs this public, same reasoning as `epicerieProduit`. */
  /^\/main\/epiceries\/[^/]+\/rayons(\/[^/]+)?\/?$/,
  /**
   * The top-level "Toutes les épiceries" listing — exact match only (not a
   * `PROTECTED_EXCEPTIONS` prefix entry, which would also expose the
   * still-protected `epicerieBonsPlans` nested under the same `/main/epiceries/:slug/`
   * path, before it became public too). The discovery funnel's CTAs ("Trouver une épicerie près de chez
   * moi" on À propos/Comment ça marche) need this reachable by anonymous visitors.
   */
  /^\/main\/epiceries\/?$/,
];

export function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.includes(pathname);
}

/**
 * First segments that exist under `/main` ("panier", "epiceries"…), read off
 * `routes.main` itself. Anything else there is a dead link: it gets the 404
 * page rather than a sign-in that would lead nowhere.
 */
const MAIN_SECTIONS = new Set(
  Object.values(routes.main).flatMap((route) => {
    const path = typeof route === "function" ? (route as (...args: string[]) => string)("x", "x") : route;
    const section = /^\/main\/([^/?]+)/.exec(path)?.[1];
    return section ? [section] : [];
  })
);

function isUnknownMainPath(pathname: string): boolean {
  const section = /^\/main\/([^/]+)/.exec(pathname)?.[1];
  return section !== undefined && !MAIN_SECTIONS.has(section);
}

/**
 * Paths under `/main` with no page to sign in for: a section that is only a
 * prefix of other pages (`/main/commercants`) and a feature switched off
 * (`/main/precommandes`). They get the 404 page straight away.
 */
function isUnservedMainPath(pathname: string): boolean {
  const path = pathname.replace(/\/$/, "");
  if (path === "/main/commercants") return true;
  return !FEATURE_FLAGS.precommandesEnabled && (path === routes.main.preorders || path.startsWith(`${routes.main.preorders}/`));
}

export function isProtectedRoute(pathname: string): boolean {
  if (isUnknownMainPath(pathname) || isUnservedMainPath(pathname)) return false;
  if (PROTECTED_EXCEPTIONS.some((exception) => pathname === exception || pathname.startsWith(`${exception}/`))) {
    return false;
  }
  if (PROTECTED_EXCEPTION_PATTERNS.some((pattern) => pattern.test(pathname))) {
    return false;
  }
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/** Builds the login URL, preserving where the user was headed. */
export function buildLoginUrl(callbackUrl?: string | null): string {
  if (!callbackUrl || callbackUrl === routes.auth.login) {
    return routes.auth.login;
  }
  const params = new URLSearchParams({ callbackUrl });
  return `${routes.auth.login}?${params.toString()}`;
}

/**
 * Validates a callback URL before redirecting to it. Only same-site,
 * absolute-path values are accepted, which rules out open-redirect
 * payloads such as `//evil.example.com`, `https://evil.example.com`,
 * `/\evil.example.com` (browsers treat `\` as `/`) or `/<TAB>/evil…`
 * (browsers strip tabs and newlines). The value is parsed against a fixed
 * origin and only its path, query and hash are returned.
 */
const CALLBACK_BASE = "http://callback.invalid";

export function resolveCallbackUrl(callbackUrl?: string | null): string {
  if (!callbackUrl) return routes.main.home;
  // Backslashes, control characters and whitespace have no place in an app path.
  if (!callbackUrl.startsWith("/") || /[\\\u0000- \u007f]/.test(callbackUrl)) return routes.main.home;
  let parsed: URL;
  try {
    parsed = new URL(callbackUrl, CALLBACK_BASE);
  } catch {
    return routes.main.home;
  }
  if (parsed.origin !== CALLBACK_BASE || !parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) return routes.main.home;
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}
