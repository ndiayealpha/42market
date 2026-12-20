"use client";

import { useQuery } from "@tanstack/react-query";

import type { ProductDetail } from "@/src/domain/product-detail";
import { productDetailRepository } from "@/src/services/product-detail.repository";

/** Same shape as every other repository-backed hook (`useCatalogProducts`, `useStoreDetail`) — the route itself already resolved/validated the product server-side; this is the client-side re-fetch `ProductDetailView` renders from. */
/** `initialProduct`: the copy the route already loaded server-side — rendered at once (and in the HTML) instead of a skeleton. */
export function useProductDetail(storeSlug: string, productSlug: string, initialProduct?: ProductDetail) {
  const query = useQuery({
    queryKey: ["product-detail", storeSlug, productSlug],
    queryFn: () => productDetailRepository.getProduct(storeSlug, productSlug),
    initialData: initialProduct,
  });

  return {
    product: query.data ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}
