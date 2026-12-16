"use client";

import { useState } from "react";

import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { Container } from "@/src/components/layout/Container/Container";
import { PreordersSection } from "@/src/features/preorders/PreordersSection";
import { BestSellersSection } from "@/src/features/store-page/BestSellersSection";
import { CategoriesSection } from "@/src/features/store-page/CategoriesSection";
import { LimitedStockSection } from "@/src/features/store-page/LimitedStockSection";
import { OffersBanner } from "@/src/features/store-page/OffersBanner";
import { StoreHeaderCard } from "@/src/features/store-page/StoreHeaderCard";
import { StoreCatalogDesktop } from "@/src/features/store-page/desktop/StoreCatalogDesktop";
import { REVIEWS_ANCHOR } from "@/src/features/store-page/desktop/StoreSidebar";
import { ShopReviewsSection } from "@/src/features/reviews/ShopReviewsSection";
import { routes } from "@/src/lib/routing/routes";
import { useBestSellers } from "@/src/hooks/useBestSellers";
import { useLimitedStock } from "@/src/hooks/useLimitedStock";
import { usePreorderCampaigns } from "@/src/hooks/usePreorderCampaigns";
import { useStoreCategories } from "@/src/hooks/useStoreCategories";
import { useStoreDetail } from "@/src/hooks/useStoreDetail";
import { useStoreOffers } from "@/src/hooks/useStoreOffers";
import { useAddProductToCart } from "@/src/hooks/useAddProductToCart";

export interface StorePageViewProps {
  slug: string;
}

/** What a rail card needs to become a real cart line (its `products.id`). */
interface RailProduct {
  id: string;
  productId?: string;
  storeName?: string;
  image: { src?: string; alt: string };
}

/** The one place that knows this page's data and section order — every section below it is a pure presentational component taking typed props. */
export function StorePageView({ slug }: StorePageViewProps) {
  const [now] = useState(() => new Date());

  const storeQuery = useStoreDetail(slug);
  const categoriesQuery = useStoreCategories(slug);
  const offersQuery = useStoreOffers(slug);
  const limitedStockQuery = useLimitedStock(slug);
  const bestSellersQuery = useBestSellers(slug);
  const preordersQuery = usePreorderCampaigns();
  const { addToCart, dialog: cartDialog } = useAddProductToCart();

  function addRailProduct(item: RailProduct | undefined, name: string, price: number, packagingLabel: string) {
    if (!item?.productId) return;
    addToCart({ id: item.productId, name, packagingLabel, price, image: item.image, storeSlug: slug, storeName: item.storeName ?? storeQuery.store?.name ?? "" });
  }

  if (!storeQuery.store) {
    return null;
  }

  const store = storeQuery.store;

  return (
    <>
      {/* ≥1024px: the Figma "Home page épicerie" catalogue; below, the mobile page as it was. */}
      <div className="hidden bg-mk-page lg:block">
        <StoreCatalogDesktop store={store} now={now} scope={{ type: "all" }} view="tout">
          <div className="mt-4 flex flex-col gap-8 border border-mk-line/70 bg-surface p-5 empty:hidden">
            <ShopReviewsSection slug={slug} shopName={store.name} anchorId={REVIEWS_ANCHOR} />
            <PreordersSection campaigns={preordersQuery.campaigns} isLoading={preordersQuery.isLoading} />
          </div>
        </StoreCatalogDesktop>
      </div>
      <Container className="flex flex-col gap-12 py-6 lg:hidden">
        <Breadcrumb
          items={[
            { label: "Accueil", href: routes.main.home },
            { label: "Épiceries", href: routes.main.epiceries },
            { label: store.name },
          ]}
        />

        <StoreHeaderCard store={store} now={now} />

        <CategoriesSection
          categories={categoriesQuery.categories}
          isLoading={categoriesQuery.isLoading}
          isError={categoriesQuery.isError}
          onRetry={categoriesQuery.refetch}
          viewAllHref={routes.main.epicerieRayons(slug)}
        />

        <OffersBanner
          offers={offersQuery.offers}
          totalCount={offersQuery.summary?.totalCount ?? 0}
          isLoading={offersQuery.isLoading}
          isError={offersQuery.isError}
          onRetry={offersQuery.refetch}
          onAdd={(offerId) => {
            const offer = offersQuery.offers.find((candidate) => candidate.id === offerId);
            if (offer) addRailProduct(offer, offer.title, offer.price.amount, offer.packagingLabel ?? "");
          }}
        />


        <LimitedStockSection
          items={limitedStockQuery.items}
          storeSlug={slug}
          isLoading={limitedStockQuery.isLoading}
          isError={limitedStockQuery.isError}
          onRetry={limitedStockQuery.refetch}
          onAdd={(itemId) => {
            const item = limitedStockQuery.items.find((candidate) => candidate.id === itemId);
            if (item) addRailProduct(item, item.name, item.price, item.subtitle);
          }}
        />

        <BestSellersSection
          bestSellers={bestSellersQuery.bestSellers}
          storeSlug={slug}
          isLoading={bestSellersQuery.isLoading}
          isError={bestSellersQuery.isError}
          onRetry={bestSellersQuery.refetch}
          onAdd={(bestSellerId) => {
            const bestSeller = bestSellersQuery.bestSellers.find((candidate) => candidate.id === bestSellerId);
            if (bestSeller) addRailProduct(bestSeller, bestSeller.name, bestSeller.price, bestSeller.unitLabel);
          }}
        />


        <ShopReviewsSection slug={slug} shopName={store.name} />

        <PreordersSection campaigns={preordersQuery.campaigns} isLoading={preordersQuery.isLoading} />
        {cartDialog}
      </Container>
    </>
  );
}
