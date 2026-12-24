import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { StorePageView } from "@/src/components/store-page/store-page-view";
import { routes } from "@/src/lib/routing/routes";
import { storeDetailRepository } from "@/src/services/store-detail.repository";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const store = await storeDetailRepository.getStore(slug);
  if (!store) {
    return { title: "Épicerie introuvable | 42 Markets", robots: { index: false, follow: false } };
  }

  const city = store.address?.city;
  return {
    title: city ? `Épicerie ${store.name} — ${city} | 42 Markets` : `Épicerie ${store.name} | 42 Markets`,
    description: `Commandez en Click & Collect chez ${store.name}${city ? ` à ${city}` : ""} et retirez vos courses au comptoir, sans frais de retrait.`,
    alternates: { canonical: routes.main.epicerieDetail(slug) },
  };
}

/**
 * PUBLIC and indexable, same treatment as `epicerieProduit` (no
 * `verifySession`) — a shopper should be able to browse a store's catalog
 * before creating an account, same reasoning as the fiche produit.
 */
export default async function StoreDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const store = await storeDetailRepository.getStore(slug);
  if (!store) {
    notFound();
  }

  return <StorePageView slug={slug} initialStore={store} />;
}
