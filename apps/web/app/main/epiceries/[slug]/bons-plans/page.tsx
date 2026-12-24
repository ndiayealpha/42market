import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { parsePromoFilterType } from "@/src/domain/promotions";
import { StorePromosView } from "@/src/features/catalog/StorePromosView";
import { routes } from "@/src/lib/routing/routes";
import { promotionsRepository } from "@/src/services/promotions.repository";
import { storeDetailRepository } from "@/src/services/store-detail.repository";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ type?: string; rayon?: string; epiceries?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const store = await storeDetailRepository.getStore(slug);
  if (!store) {
    return { title: "Épicerie introuvable | 42 Markets", robots: { index: false, follow: false } };
  }
  return {
    title: `Bons plans de ${store.name} | 42 Markets`,
    // Filters are a view preference, not a distinct page — keep them out of the canonical URL.
    alternates: { canonical: routes.main.epicerieBonsPlans(slug) },
  };
}

export default async function StorePromosPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { type, rayon, epiceries } = await searchParams;
  // Public (see PROTECTED_EXCEPTION_PATTERNS): only public catalog data is read here; cart/favorite actions ask for a session at the click.

  const store = await storeDetailRepository.getStore(slug);
  if (!store) {
    notFound();
  }

  const scopeOptions = await promotionsRepository.getScopeOptions();
  const requestedSlugs = epiceries?.split(",").filter(Boolean);
  const validSlugs = requestedSlugs?.filter((requestedSlug) => scopeOptions.some((option) => option.slug === requestedSlug));
  // Defaults to THIS store only, not every partner store — this page is
  // "Bons plans de {store.name}", not a cross-store comparison. Picking
  // other épiceries via the filter bar's multi-select remains possible
  // (an explicit, opt-in broadening), it just never happens silently.
  const selectedScopeSlugs = validSlugs && validSlugs.length > 0 ? validSlugs : [slug];

  return (
    <StorePromosView
      store={store}
      now={new Date()}
      activeType={parsePromoFilterType(type)}
      activeAisleId={rayon}
      selectedScopeSlugs={selectedScopeSlugs}
    />
  );
}
