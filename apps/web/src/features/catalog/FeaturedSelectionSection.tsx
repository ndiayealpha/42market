import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Section } from "@/src/components/layout/Section/Section";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import type { FlashSale } from "@/src/domain/promotions";
import type { PromoProduct } from "@/src/domain/promotions";
import { formatNumber } from "@/src/lib/format";

import { FlashSaleEyebrow } from "./FlashSaleEyebrow";
import { ProductRail } from "./ProductRail";

export interface FeaturedSelectionSectionProps {
  flashSale: FlashSale | null;
  now: Date;
  products: PromoProduct[];
  totalCount: number;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  /** False once the périmètre selector is down to one store — its name on every card would be redundant (rule 9: "UneSeuleBoutique"). */
  showStoreName?: boolean;
  /** A real page listing the whole selection — the "Voir toute la sélection" button is hidden without one. */
  allHref?: string;
}

function FeaturedSkeleton() {
  return (
    <div className="flex gap-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <Skeleton key={index} width={190} height={320} radius="xl" />
      ))}
    </div>
  );
}

/** B3 — the flash-sale eyebrow only renders when a flash sale is actually active (rule 10: "pas de vente flash → pastille masquée"). */
export function FeaturedSelectionSection({
  flashSale,
  now,
  products,
  totalCount,
  isLoading,
  isError,
  onRetry,
  showStoreName = true,
  allHref,
}: FeaturedSelectionSectionProps) {
  return (
    <Section
      id="selection-vedette"
      eyebrow={flashSale && <FlashSaleEyebrow flashSale={flashSale} now={now} />}
      title="Sélection en vedette"
      action={
        allHref ? (
          <ButtonLink href={allHref} variant="soft" icon={<Icon name="arrow-right" size={16} />}>
            Voir toute la sélection ({formatNumber(totalCount)})
          </ButtonLink>
        ) : undefined
      }
    >
      <div className="mt-4">
        <AsyncSection isLoading={isLoading} isError={isError} isEmpty={products.length === 0} onRetry={onRetry} skeleton={<FeaturedSkeleton />}>
          {/* Distinct name from the section's own "Sélection en vedette" landmark — two nested regions can't share one accessible name (axe: landmark-unique). */}
          <ProductRail products={products} showArrows showStoreName={showStoreName} ariaLabel="Produits de la sélection en vedette" />
        </AsyncSection>
      </div>
    </Section>
  );
}
