"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/**
 * A list page's filter / search / page kept in the URL (shareable, survives
 * a reload, back button works). Unknown values fall back to the first
 * allowed one; changing anything but the cursor goes back to page 1.
 */
export function useAdminListParams<F extends string>(filters: readonly F[], keys: { filter?: string } = {}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filterKey = keys.filter ?? "filtre";

  const rawFilter = searchParams.get(filterKey);
  const filter = (filters as readonly string[]).includes(rawFilter ?? "") ? (rawFilter as F) : filters[0]!;
  const q = searchParams.get("q") ?? "";
  const cursor = Math.max(0, Number.parseInt(searchParams.get("page") ?? "0", 10) || 0);

  const update = useCallback(
    (changes: Record<string, string | number | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === "" || value === 0) next.delete(key);
        else next.set(key, String(value));
      }
      if (!("page" in changes)) next.delete("page");
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [searchParams, router, pathname]
  );

  return {
    filter,
    q,
    cursor,
    searchParams,
    setFilter: useCallback((value: F) => update({ [filterKey]: value === filters[0] ? null : value }), [update, filterKey, filters]),
    setQ: useCallback((value: string) => update({ q: value }), [update]),
    setCursor: useCallback((value: number) => update({ page: value }), [update]),
    update,
  };
}

/** `?filter=…&q=…&cursor=…` for the API, from the page's state. */
export function adminListQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== "") search.set(key, String(value));
  return search.toString();
}
