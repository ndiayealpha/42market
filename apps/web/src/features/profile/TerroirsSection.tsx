import { CardGrid } from "@/src/components/layout/CardGrid/CardGrid";
import { Section } from "@/src/components/layout/Section/Section";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import type { Terroir } from "@/src/domain/terroir";

import { AddTerroirCard } from "./AddTerroirCard";
import { TerroirCard } from "./TerroirCard";

export interface TerroirsSectionProps {
  terroirs: Terroir[];
  suggestionLabel: string;
  isLoading: boolean;
  isError: boolean;
}

function TerroirsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <Skeleton key={index} height={220} radius="2xl" />
      ))}
    </div>
  );
}

/** Read from the origins of the customer's orders — nothing to edit by hand, so no "Modifier" link (it led to a page without any terroir field). */
export function TerroirsSection({ terroirs, suggestionLabel, isLoading, isError }: TerroirsSectionProps) {
  return (
    <Section
      id="terroirs"
      title="Mes terroirs de cœur"
      subtitle="Déduits des origines des produits de vos commandes : ils évoluent avec vos achats."
    >
      <div className="mt-4">
        <AsyncSection isLoading={isLoading} isError={isError} skeleton={<TerroirsSkeleton />}>
          <CardGrid columns={3}>
            {terroirs.map((terroir) => (
              <TerroirCard key={terroir.id} terroir={terroir} />
            ))}
            <AddTerroirCard suggestionLabel={suggestionLabel} />
          </CardGrid>
        </AsyncSection>
      </div>
    </Section>
  );
}
