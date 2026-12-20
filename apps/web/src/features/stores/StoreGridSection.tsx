import type { ReactNode } from "react";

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
}

/** The one grid section behind every store list on the home/épiceries pages — only the props passed in differ. */
export function StoreGridSection({ id, title, subtitle, eyebrow, action, stores, isLoading, emptyMessage, twoPerRowOnPhone = false, toolbar }: StoreGridSectionProps) {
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
          {stores.map((store, index) => (
            <li key={store.id}>
              <StoreCard store={store} compactOnPhone={twoPerRowOnPhone} eager={index < 4} />
            </li>
          ))}
        </CardGrid>
      )}
    </Section>
  );
}
