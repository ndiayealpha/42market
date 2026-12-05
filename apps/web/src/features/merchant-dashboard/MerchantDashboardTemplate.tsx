import Link from "next/link";

import { Badge } from "@/src/components/atoms/Badge/Badge";
import { Card } from "@/src/components/atoms/Card/Card";
import { Chip } from "@/src/components/atoms/Chip/Chip";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { StoreOpenBadge } from "@/src/components/atoms/StoreOpenBadge/StoreOpenBadge";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import type { OrdersSummary, RevenueSummary } from "@/src/domain/merchant-dashboard";
import { getOpeningStatus, type MerchantStoreProfile } from "@/src/domain/merchant-profile";
import { formatStockAvailability, type MerchantStockItem } from "@/src/domain/merchant-stock";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantPageHeader } from "./MerchantPageHeader";

export interface MerchantDashboardTemplateProps {
  profile: MerchantStoreProfile | null;
  ordersSummary: OrdersSummary;
  /** Count of every "stock-bas" item, independent of the `alertItems` slice shown below — so the chip never undercounts once there are more than fit on the dashboard. */
  lowStockCount: number;
  revenue: RevenueSummary;
  alertItems: MerchantStockItem[];
  /** First "prêt" order, if any — "Valider un retrait" jumps straight to its pickup-code screen; falls back to the filtered orders list when nothing is ready yet. */
  nextReadyOrderId: string | null;
  now: Date;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

const SKELETON_KEYS = ["skeleton-1", "skeleton-2", "skeleton-3", "skeleton-4"];

interface ActivityTileProps {
  dotClassName: string;
  value: number;
  unit: string;
  label: string;
  href: string;
}

function ActivityTile({ dotClassName, value, unit, label, href }: ActivityTileProps) {
  return (
    <Link href={href} className="block">
      <Card variant="outlined" className="flex flex-col gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <span className={`inline-block h-2 w-2 rounded-full ${dotClassName}`} aria-hidden />
          {label}
        </span>
        <p className="text-2xl font-extrabold text-foreground-strong">
          {value} <span className="text-sm font-medium text-muted-foreground">{unit}</span>
        </p>
      </Card>
    </Link>
  );
}

/** Dashboard content + real arithmetic read from props (apps/api's stats via `toOrdersSummary`/`toRevenueSummary`, `getOpeningStatus`/`filterStockItems`) — never hardcoded figures. */
export function MerchantDashboardTemplate({
  profile,
  ordersSummary,
  lowStockCount,
  revenue,
  alertItems,
  nextReadyOrderId,
  now,
  isLoading,
  isError,
  onRetry,
}: MerchantDashboardTemplateProps) {
  const openingStatus = profile?.openingHours ? getOpeningStatus(profile.openingHours, now) : null;
  const scanHref = nextReadyOrderId ? routes.commercant.orderPickup(nextReadyOrderId) : `${routes.commercant.orders}?filtre=pret`;

  return (
    <Container className="flex flex-col gap-4 py-2 pb-24 md:pb-12">
      <MerchantPageHeader title="Tableau de bord" backHref={null} />

      <AsyncSection
        isLoading={isLoading}
        isError={isError}
        onRetry={onRetry}
        skeleton={
          <div className="flex flex-col gap-4">
            <Skeleton width="100%" height={72} radius="xl" />
            <Skeleton width="100%" height={140} radius="xl" />
            <div className="grid grid-cols-2 gap-3">
              {SKELETON_KEYS.map((key) => (
                <Skeleton key={key} width="100%" height={90} radius="xl" />
              ))}
            </div>
          </div>
        }
      >
        <div className="flex flex-col gap-4 md:grid md:grid-cols-3 md:items-start md:gap-6">
          <div className="flex flex-col gap-3 md:col-span-3">
            {profile && (
              <div className="flex flex-col gap-1.5">
                <p className="text-xl font-extrabold text-foreground-strong">Bonjour {profile.ownerFirstName}</p>
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  {profile.storeName}
                  <span className="inline-flex items-center gap-1">
                    <Icon name="location" size={14} decorative />
                    {profile.address.postalCode}, {profile.address.country}
                  </span>
                </p>
                {openingStatus && (
                  <div className="flex items-center gap-2">
                    <StoreOpenBadge isOpen={openingStatus.isOpen} label={openingStatus.label} />
                    <Link href={routes.commercant.profile} className="text-xs font-semibold text-foreground-strong underline">
                      Modifier
                    </Link>
                  </div>
                )}
                <Link href={routes.commercant.reviews} className="flex w-fit items-center gap-1 text-xs font-semibold text-foreground-strong underline">
                  <Icon name="star" size={14} decorative />
                  Avis clients
                </Link>
              </div>
            )}
          </div>

          <div className="md:col-span-2 md:row-span-2 flex flex-col gap-4">
            <Card variant="elevated" className="!bg-foreground-strong !text-white">
              <div className="flex items-start justify-between gap-3">
                <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-white/70 uppercase">
                  <Icon name="credit-card" size={16} decorative />
                  Recettes du jour
                </p>
                {revenue.changePercent !== null && (
                  <Badge variant="label" color={revenue.changePercent >= 0 ? "success" : "danger"}>
                    {revenue.changePercent >= 0 ? "+" : ""}
                    {revenue.changePercent}% vs hier
                  </Badge>
                )}
              </div>
              <p className="mt-2 text-3xl font-extrabold">{formatPrice(revenue.totalRevenue)}</p>
              <div className="mt-4 flex items-center gap-6 border-t border-white/15 pt-3 text-sm">
                <div>
                  <p className="text-white/60">Commandes réalisées</p>
                  <p className="font-bold">{revenue.completedOrderCount}</p>
                </div>
                <div>
                  <p className="text-white/60">Panier moyen</p>
                  <p className="font-bold">{formatPrice(revenue.averageBasket)}</p>
                </div>
              </div>
            </Card>

            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-foreground-strong">Activité comptoir</p>
                <span className="text-xs text-muted-foreground">Aujourd&apos;hui</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <ActivityTile
                  dotClassName="bg-foreground-strong"
                  value={ordersSummary.aPreparer}
                  unit="colis"
                  label="À préparer"
                  href={`${routes.commercant.orders}?filtre=a-preparer`}
                />
                <ActivityTile
                  dotClassName="bg-success"
                  value={ordersSummary.pret}
                  unit="clients"
                  label="Prêtes au retrait"
                  href={`${routes.commercant.orders}?filtre=pret`}
                />
              </div>
            </section>

            <Link
              href={routes.commercant.orders}
              className="flex items-center justify-between rounded-xl border border-catalog-line bg-surface px-4 py-3 text-sm font-bold text-foreground-strong"
            >
              Accéder aux commandes du jour
              <Icon name="arrow-right" size={18} decorative />
            </Link>

            <Link
              href={scanHref}
              className="flex items-center justify-center gap-2 rounded-xl bg-foreground-strong px-4 py-3 text-sm font-bold text-white"
            >
              <Icon name="qr-code" size={18} decorative />
              Valider un retrait (code client)
            </Link>
          </div>

          <section className="flex flex-col gap-2 md:col-span-1">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-foreground-strong">Alerte stock bas</p>
              {lowStockCount > 0 && (
                <Chip tone="cream" size="xs">
                  {lowStockCount} référence{lowStockCount > 1 ? "s" : ""}
                </Chip>
              )}
            </div>
            {alertItems.length === 0 ? (
              <EmptyState icon="archive" title="Aucune alerte stock bas pour le moment." />
            ) : (
              <div className="flex flex-col gap-2">
                {alertItems.map((item) => (
                  <Link key={item.id} href={routes.commercant.stockDetail(item.id)} className="flex items-center justify-between gap-3 rounded-xl border border-catalog-line bg-surface p-3">
                    <div className="flex min-w-0 items-start gap-2">
                      <span className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full bg-catalog-badge-orange" aria-hidden />
                      <div className="min-w-0">
                        <p className="truncate font-heading text-sm font-bold text-foreground-strong">{item.name}</p>
                        <p className="truncate text-xs text-muted-foreground">Reste : {formatStockAvailability(item)}</p>
                      </div>
                    </div>
                    {item.lowStockThreshold != null && <span className="shrink-0 text-xs font-semibold text-muted-foreground">Seuil : {item.lowStockThreshold}</span>}
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </AsyncSection>
    </Container>
  );
}
