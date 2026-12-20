"use client";

import { useState } from "react";

import { PreordersSection } from "@/src/features/preorders/PreordersSection";
import { StoreCatalogDesktop } from "@/src/features/store-page/desktop/StoreCatalogDesktop";
import { REVIEWS_ANCHOR } from "@/src/features/store-page/desktop/StoreSidebar";
import { ShopReviewsSection } from "@/src/features/reviews/ShopReviewsSection";
import { usePreorderCampaigns } from "@/src/hooks/usePreorderCampaigns";
import { useStoreDetail } from "@/src/hooks/useStoreDetail";
import type { StoreDetail } from "@/src/domain/store-detail";

export interface StorePageViewProps {
  slug: string;
  /** Loaded by the server page: rendered straight away (and in the HTML) rather than after a client round trip. */
  initialStore?: StoreDetail;
}

/**
 * The store home: the Figma "Home page épicerie" catalogue at every size —
 * three columns from 1024px, and below, the same content with the sidebar as
 * a header card + chips and the filters in a bottom sheet (`StoreCatalogDesktop`).
 */
export function StorePageView({ slug, initialStore }: StorePageViewProps) {
  const [now] = useState(() => new Date());

  const storeQuery = useStoreDetail(slug, initialStore);
  const preordersQuery = usePreorderCampaigns();

  if (!storeQuery.store) {
    return null;
  }

  const store = storeQuery.store;

  return (
    <div className="bg-mk-page">
      <StoreCatalogDesktop store={store} now={now} scope={{ type: "all" }} view="tout">
        <div className="mt-4 flex flex-col gap-8 rounded-2xl border border-mk-line/70 bg-surface p-5 empty:hidden">
          <ShopReviewsSection slug={slug} shopName={store.name} anchorId={REVIEWS_ANCHOR} />
          <PreordersSection campaigns={preordersQuery.campaigns} isLoading={preordersQuery.isLoading} />
        </div>
      </StoreCatalogDesktop>
    </div>
  );
}
