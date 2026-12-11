"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { AddCatalogProductInput, CreateCatalogProductInput } from "@42markets/contracts";

import type { StockFilter } from "@/src/domain/merchant-stock";
import { merchantStockRepository, type StockListFilters } from "@/src/services/merchant-stock.repository";
import { useToast } from "@/src/providers/toast-provider";

/**
 * One Stocks chip, paged by apps/api (24 products a page; the next page
 * loads when the list's end scrolls into view). Keys live under
 * "merchant-stock", so any product update refreshes them.
 */
export function useMerchantStockPage(filter: StockFilter, search = "", options: { limit?: number; enabled?: boolean } & StockListFilters = {}) {
  const { limit, enabled = true, rayon, tag, sort } = options;
  const query = useInfiniteQuery({
    queryKey: ["merchant-stock", "list", filter, search.trim(), limit ?? null, rayon ?? null, tag ?? null, sort ?? "rayon"],
    queryFn: ({ pageParam }) => merchantStockRepository.getPage({ filter, search, cursor: pageParam, limit, rayon, tag, sort }),
    enabled,
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    totalCount: query.data?.pages[0]?.totalCount ?? 0,
    counts: query.data?.pages[0]?.counts ?? null,
    summary: query.data?.pages[0]?.summary ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    hasMore: Boolean(query.hasNextPage),
    isLoadingMore: query.isFetchingNextPage,
    isLoadMoreError: query.isFetchNextPageError,
    loadMore: () => query.fetchNextPage(),
    refetch: query.refetch,
  };
}

export function useMerchantStockItem(id: string) {
  const query = useQuery({
    queryKey: ["merchant-stock", "item", id],
    queryFn: () => merchantStockRepository.getItem(id),
    enabled: id.length > 0,
  });

  return {
    item: query.data ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

/** Stocks › Date courte: potential revenue, items on sale, followers, and the flash-sale alert to them. */
export function useMerchantAntiGaspi(options: { enabled?: boolean } = {}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const summary = useQuery({
    queryKey: ["merchant-stock", "anti-gaspi"],
    enabled: options.enabled ?? true,
    queryFn: () => merchantStockRepository.getAntiGaspiSummary(),
  });
  const alert = useMutation({
    mutationFn: () => merchantStockRepository.sendFlashAlert(),
    onSuccess: ({ notifiedCount, summary: next }) => {
      queryClient.setQueryData(["merchant-stock", "anti-gaspi"], next);
      toast.show(
        notifiedCount > 0 ? `${notifiedCount} client${notifiedCount > 1 ? "s" : ""} alerté${notifiedCount > 1 ? "s" : ""} dans l'application.` : "Aucun client n'a encore votre épicerie en favori.",
        notifiedCount > 0 ? "success" : "info"
      );
    },
    onError: (error) => toast.show(error.message, "error"),
  });
  return { summary: summary.data ?? null, sendAlert: () => alert.mutate(), isSending: alert.isPending };
}

/** The shop's aisles with their product counts (Stocks filters, product creation). */
export function useMerchantAisles(options: { enabled?: boolean } = {}) {
  const query = useQuery({ queryKey: ["merchant-stock", "aisles"], queryFn: () => merchantStockRepository.getAisles(), enabled: options.enabled ?? true });
  return { aisles: query.data ?? [], isLoading: query.isPending && (options.enabled ?? true), isError: query.isError };
}

/**
 * The global catalog search behind "Ajouter des produits", paged by
 * apps/api. Pass an already-debounced query. Results share the
 * "merchant-stock" key so adding a product refreshes their "déjà ajouté" flag.
 */
export function useCatalogSearch(q: string, options: { rayon?: string; limit?: number } = {}) {
  const query = useInfiniteQuery({
    queryKey: ["merchant-stock", "catalog", q.trim(), options.rayon ?? null, options.limit ?? null],
    queryFn: ({ pageParam }) => merchantStockRepository.searchCatalog({ q, rayon: options.rayon, cursor: pageParam, limit: options.limit }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    placeholderData: (previous) => previous,
  });
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    totalCount: query.data?.pages[0]?.totalCount ?? 0,
    isLoading: query.isPending,
    /** A new query is loading while the previous results are still shown. */
    isFetching: query.isFetching && !query.isFetchingNextPage,
    isError: query.isError,
    hasMore: Boolean(query.hasNextPage),
    isLoadingMore: query.isFetchingNextPage,
    loadMore: () => query.fetchNextPage(),
    refetch: query.refetch,
  };
}

export function useAddFromCatalog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddCatalogProductInput) => merchantStockRepository.addFromCatalog(input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["merchant-stock"] }),
  });
}

export function useCreateCatalogProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCatalogProductInput) => merchantStockRepository.createProduct(input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["merchant-stock"] }),
  });
}

/** "Supprimer du catalogue" — the API refuses while the product sits in an open order. */
export function useDeleteMerchantStockItem() {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (id: string) => merchantStockRepository.deleteItem(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["merchant-stock"] }),
    onError: (error) => toast.show(error.message, "error"),
  });
}
