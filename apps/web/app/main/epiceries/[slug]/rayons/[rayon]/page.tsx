import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { parseCatalogSort } from "@/src/domain/catalog";
import { parseStoreCatalogView } from "@/src/domain/store-catalog-filters";
import { StoreCatalogView } from "@/src/features/catalog/StoreCatalogView";
import { routes } from "@/src/lib/routing/routes";
import { storeDetailRepository } from "@/src/services/store-detail.repository";

interface PageProps {
  params: Promise<{ slug: string; rayon: string }>;
  searchParams: Promise<{ sort?: string; sous?: string | string[]; vue?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, rayon } = await params;
  const store = await storeDetailRepository.getStore(slug);
  const categories = store ? await storeDetailRepository.getCategories(slug) : [];
  // Same rule as the page below: an unknown aisle (or the "deals" pseudo-aisle) is a 404 — no canonical for a page that doesn't exist.
  const aisle = categories.find((category) => category.id === rayon && category.variant !== "deals");
  if (!store || !aisle) {
    return { title: "Rayon introuvable | 42 Markets", robots: { index: false, follow: false } };
  }
  return {
    title: `${aisle.label} — ${store.name} | 42 Markets`,
    alternates: { canonical: routes.main.epicerieRayon(slug, rayon) },
  };
}

/** PUBLIC and indexable, same reasoning as the parent `/rayons` route. */
export default async function StoreCatalogAislePage({ params, searchParams }: PageProps) {
  const { slug, rayon } = await params;
  const { sort, sous, vue } = await searchParams;

  const store = await storeDetailRepository.getStore(slug);
  if (!store) {
    notFound();
  }

  const categories = await storeDetailRepository.getCategories(slug);
  const isKnownAisle = categories.some((category) => category.id === rayon && category.variant !== "deals");
  if (!isKnownAisle) {
    notFound();
  }

  return (
    <StoreCatalogView
      store={store}
      now={new Date()}
      scope={{ type: "rayon", slug: rayon }}
      initialSort={parseCatalogSort(sort)}
      // Desktop only: the left rail's "Rayons en arrivage" narrows the new arrivals to this aisle (`?vue=nouveautes`).
      view={parseStoreCatalogView(vue)}
      subcategory={typeof sous === "string" && sous.trim() ? sous.trim() : undefined}
    />
  );
}
