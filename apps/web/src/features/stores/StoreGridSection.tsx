"use client";

import { type ReactNode, useState } from "react";

import { CardGrid } from "@/src/components/layout/CardGrid/CardGrid";
import { Section } from "@/src/components/layout/Section/Section";
import type { Store } from "@/src/domain/store";

import { StoreCard } from "./StoreCard";
import { StoreCardSkeleton } from "./StoreCardSkeleton";

const SKELETON_KEYS = ["skeleton-1", "skeleton-2", "skeleton-3"];

export interface StoreGridSectionProps {
  id: string;
  title: string;
  subtitle?: string;
  eyebrow?: ReactNode;
  action?: ReactNode;
  stores: Store[];
  isLoading?: boolean;
  emptyMessage: string;
  /** Two narrow cards per row on phones (home), instead of one wide card. */
  twoPerRowOnPhone?: boolean;
  /** Between the heading and the grid (home on phones: the filter chips). */
  toolbar?: ReactNode;
  /** Show this many cards first, then a "Voir plus" button (home on phones); all of them when omitted. */
  pageSize?: number;
}

/** The one grid section behind every store list on the home/épiceries pages — only the props passed in differ. */
export function StoreGridSection({ id, title, subtitle, eyebrow, action, stores, isLoading, emptyMessage, twoPerRowOnPhone = false, toolbar, pageSize }: StoreGridSectionProps) {
  const [visibleCount, setVisibleCount] = useState(pageSize ?? Number.POSITIVE_INFINITY);
  // A different list (new filters, new place) starts again from the first page. Compared by ids: the array itself is rebuilt on every render.
  const listKey = stores.map((store) => store.id).join(",");
  const [shownKey, setShownKey] = useState(listKey);
  if (shownKey !== listKey) {
    setShownKey(listKey);
    setVisibleCount(pageSize ?? Number.POSITIVE_INFINITY);
  }
  const visible = stores.slice(0, visibleCount);
  const remaining = stores.length - visible.length;
  const gridClassName = twoPerRowOnPhone ? "max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-3" : "";
  if (isLoading) {
    return (
      <Section id={id} title={title} subtitle={subtitle} eyebrow={eyebrow} action={action}>
        {toolbar && <div className="mb-4">{toolbar}</div>}
        <CardGrid columns={3} className={gridClassName}>
          {SKELETON_KEYS.map((key) => (
            <li key={key}>
              <StoreCardSkeleton />
            </li>
          ))}
        </CardGrid>
      </Section>
    );
  }

  return (
    <Section id={id} title={title} subtitle={subtitle} eyebrow={eyebrow} action={action}>
      {toolbar && <div className="mb-4">{toolbar}</div>}
      {stores.length === 0 ? (
        <p className="text-sm text-ink-muted">{emptyMessage}</p>
      ) : (
        <CardGrid columns={3} className={gridClassName}>
          {visible.map((store, index) => (
            <li key={store.id}>
              <StoreCard store={store} compactOnPhone={twoPerRowOnPhone} eager={index < 4} />
            </li>
          ))}
        </CardGrid>
      )}
      {pageSize && remaining > 0 && (
        <button
          type="button"
          onClick={() => setVisibleCount((count) => count + pageSize)}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-mk-brown bg-white text-sm font-bold text-mk-brown focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
        >
          Voir plus d&apos;épiceries (+{Math.min(remaining, pageSize)})
        </button>
      )}
    </Section>
  );
}
