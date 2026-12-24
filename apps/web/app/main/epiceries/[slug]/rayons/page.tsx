import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { parseCatalogSort } from "@/src/domain/catalog";
import { parseStoreCatalogView } from "@/src/domain/store-catalog-filters";
import { StoreCatalogView } from "@/src/features/catalog/StoreCatalogView";
import { routes } from "@/src/lib/routing/routes";
import { storeDetailRepository } from "@/src/services/store-detail.repository";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string; vue?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const store = await storeDetailRepository.getStore(slug);
  if (!store) {
    return { title: "Épicerie introuvable | 42 Markets", robots: { index: false, follow: false } };
  }
  return {
    title: `Tous les rayons — ${store.name} | 42 Markets`,
    // Sort is a display preference, not a distinct page — keep it out of the canonical URL.
    alternates: { canonical: routes.main.epicerieRayons(slug) },
  };
}

/** PUBLIC and indexable (no `verifySession`) — a shopper must be able to browse the real catalog and add to cart before creating an account, same reasoning as `epicerieProduit`. */
export default async function StoreCatalogPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { sort, vue } = await searchParams;

  const store = await storeDetailRepository.getStore(slug);
  if (!store) {
    notFound();
  }

  return <StoreCatalogView store={store} now={new Date()} scope={{ type: "all" }} initialSort={parseCatalogSort(sort)} view={parseStoreCatalogView(vue)} />;
}
