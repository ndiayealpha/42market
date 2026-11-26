"use client";

import { useState } from "react";

import { countOrdersByFilter, filterOrders, type OrderFilter } from "@/src/domain/merchant-orders";
import { MERCHANT_ORDERS_NOW } from "@/src/data/merchant-orders.mock";
import { useMerchantOrders } from "@/src/hooks/useMerchantOrders";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrdersTemplate } from "./MerchantOrdersTemplate";

export interface MerchantOrdersViewProps {
  activeFilter: OrderFilter;
}

/** Thin container: wires the orders query and hands a flattened, filtered view model to the pure `MerchantOrdersTemplate`. The search field filters client-side (not a URL filter) — same split `SearchInput` is already used for elsewhere. */
export function MerchantOrdersView({ activeFilter }: MerchantOrdersViewProps) {
  const { orders, isLoading, isError, refetch } = useMerchantOrders();
  const [search, setSearch] = useState("");

  const counts = countOrdersByFilter(orders);
  const matchingFilter = filterOrders(orders, activeFilter);
  const normalizedSearch = search.trim().toLowerCase();
  const visibleOrders = normalizedSearch
    ? matchingFilter.filter((order) => order.customerName.toLowerCase().includes(normalizedSearch) || order.number.includes(normalizedSearch))
    : matchingFilter;

  function getFilterHref(filter: OrderFilter): string {
    return `${routes.commercant.orders}?filtre=${filter}`;
  }

  return (
    <MerchantOrdersTemplate
      orders={visibleOrders}
      counts={counts}
      activeFilter={activeFilter}
      getFilterHref={getFilterHref}
      searchValue={search}
      onSearchChange={setSearch}
      now={MERCHANT_ORDERS_NOW}
      isLoading={isLoading}
      isError={isError}
      onRetry={refetch}
    />
  );
}
