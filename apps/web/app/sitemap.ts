import type { MetadataRoute } from "next";

import { routes } from "@/src/lib/routing/routes";
import { SITE_URL } from "@/src/lib/seo/site-url";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";
/** Rebuilt at most once an hour: new shops and products show up without a deploy. */
export const revalidate = 3600;

const STATIC_PAGES = [
  routes.main.home,
  routes.main.epiceries,
  routes.main.bonsPlans,
  routes.main.newArrivals,
  routes.main.recipes,
  routes.main.carnet,
  routes.main.howItWorks,
  routes.main.faq,
  routes.main.about,
  routes.main.contact,
  routes.main.merchantOnboarding,
  routes.main.termsOfSale,
  routes.main.privacyPolicy,
  routes.main.mediation,
  routes.main.foodInformation,
  routes.main.sellerTerms,
];

async function getData<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${BACKEND_URL}/api/v1${path}`, { next: { revalidate } });
    if (!response.ok) return null;
    return ((await response.json()) as { data: T }).data;
  } catch {
    return null;
  }
}

/**
 * Public pages search engines should find: editorial pages, every listed
 * épicerie and its products (first 100 per shop), every recipe. An API
 * outage leaves only the static pages rather than failing the file.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const url = (path: string) => new URL(path, SITE_URL).toString();
  const [shops, recipes] = await Promise.all([
    getData<{ shops: Array<{ slug: string }> }>("/shops"),
    getData<{ recipes: Array<{ slug: string }> }>("/recipes"),
  ]);
  const shopSlugs = shops?.shops.map((shop) => shop.slug) ?? [];
  const products = await Promise.all(
    shopSlugs.map(async (shop) => {
      const page = await getData<{ products: Array<{ slug: string }> }>(`/shops/${encodeURIComponent(shop)}/products?pageSize=100`);
      return (page?.products ?? []).map((product) => routes.main.epicerieProduit(shop, product.slug));
    })
  );

  return [
    ...STATIC_PAGES.map((path) => ({ url: url(path) })),
    ...shopSlugs.map((slug) => ({ url: url(routes.main.epicerieDetail(slug)), changeFrequency: "daily" as const })),
    ...products.flat().map((path) => ({ url: url(path) })),
    ...(recipes?.recipes ?? []).map((recipe) => ({ url: url(routes.main.recipeDetail(recipe.slug)) })),
  ];
}
