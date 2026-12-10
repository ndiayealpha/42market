import Link from "next/link";
import type { ReactNode } from "react";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import {
  formatRevenueChange,
  formatStoreLocation,
  formatUnitsSold,
  type MerchantReviewsSummary,
  type MerchantTopProduct,
  type OrdersSummary,
  type RevenueSummary,
} from "@/src/domain/merchant-dashboard";
import { getOpeningStatus, type MerchantStoreProfile } from "@/src/domain/merchant-profile";
import type { MerchantStockItem } from "@/src/domain/merchant-stock";
import { formatRating } from "@/src/domain/reviews";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";
import { MerchantShellIcon } from "@/src/features/merchant-space/MerchantShellIcons";

import { MerchantPageHeader } from "./MerchantPageHeader";

/** What a dashboard side-figure query looks like to the template: its data, or why there is none yet. */
export interface DashboardSideQuery<T> {
  data: T | null;
  isLoading: boolean;
  isError: boolean;
}

export interface MerchantDashboardTemplateProps {
  profile: MerchantStoreProfile | null;
  ordersSummary: OrdersSummary;
  /** Count of every "stock-bas" item, independent of the `alertItems` slice shown below — so the chip never undercounts once there are more than fit on the dashboard. */
  lowStockCount: number;
  revenue: RevenueSummary;
  alertItems: MerchantStockItem[];
  /** First "prêt" order, if any — "Scanner un retrait" jumps straight to its pickup-code screen; falls back to the filtered orders list when nothing is ready yet. */
  nextReadyOrderId: string | null;
  /** Best sellers over the API's rolling window (`days`). */
  topProducts: DashboardSideQuery<{ days: number; products: MerchantTopProduct[] }>;
  reviews: DashboardSideQuery<MerchantReviewsSummary>;
  antiGaspi: DashboardSideQuery<{ shortDatedCount: number; followerCount: number }>;
  now: Date;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  /** "Alertes de nouvelles commandes" (ring, notifications, test) — a slot so stories can leave it out. */
  alertSettings?: ReactNode;
  /** "Prête à recevoir des commandes" / pause — first thing on the dashboard. */
  readinessCard?: ReactNode;
}

/** Figma-measured surfaces of the dashboard cards (PIL on frame 218-1680) — the shell's `--merchant-*` vars cover the rest. */
const CARD = "border border-(--merchant-line) bg-surface";
const TILE = "border border-[#e7dbd8] bg-[#faf2f1]";
const SOFT_BUTTON = "border border-catalog-line-strong bg-[#faf2f1] text-(--merchant-ink) transition-colors hover:bg-catalog-chip";
const CARD_TITLE = "font-heading text-xl font-semibold text-(--merchant-ink)";

function TrendIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M3 17l6-6 4 4 8-8M15 7h6v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CounterTile({ label, value, unit, href, valueClassName }: { label: string; value: number; unit: string; href: string; valueClassName: string }) {
  return (
    <Link href={href} className={`${TILE} flex flex-col gap-2 px-3 py-[15px] transition-colors hover:bg-catalog-chip`}>
      <span className="text-xs whitespace-nowrap text-catalog-text-secondary">{label}</span>
      <span className="flex items-baseline gap-1.5">
        <span className={`font-heading text-[22px] leading-none font-bold ${valueClassName}`}>{value}</span>
        <span className="text-xs font-medium text-catalog-text-secondary">{unit}</span>
      </span>
    </Link>
  );
}

function QuickAction({ href, icon, title, subtitle, trailing }: { href: string; icon: IconName; title: string; subtitle: ReactNode; trailing?: ReactNode }) {
  return (
    <Link href={href} className="flex min-h-[66px] items-center gap-3 border border-(--merchant-card-line) bg-[#faf2f1] px-[15px] py-3 transition-colors hover:bg-catalog-chip">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-(--merchant-card-line) bg-surface text-(--merchant-ink)">
        <Icon name={icon} size={18} decorative />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-(--merchant-ink)">
          {title}
          {trailing}
        </span>
        <span className="text-xs text-catalog-text-secondary">{subtitle}</span>
      </span>
      <Icon name="chevron-right" size={18} className="shrink-0 text-(--merchant-ink)" decorative />
    </Link>
  );
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

function antiGaspiSubtitle({ data, isLoading, isError }: MerchantDashboardTemplateProps["antiGaspi"]): string {
  if (isLoading) return "Chargement…";
  if (isError || !data) return "Déstockage express anti-gaspillage";
  if (data.shortDatedCount === 0) return "Aucun produit à date courte pour le moment";
  return `${plural(data.shortDatedCount, "produit")} à date courte · ${plural(data.followerCount, "client")} à alerter`;
}

function reviewsSubtitle({ data, isLoading, isError }: MerchantDashboardTemplateProps["reviews"]): string {
  if (isLoading) return "Chargement…";
  if (isError || !data) return "Lire et répondre aux avis de vos clients";
  if (data.reviewCount === 0) return "Aucun avis pour l'instant";
  // Only customers who collected an order can review: every review is a verified one.
  const verified = `${data.reviewCount} avis vérifié${data.reviewCount > 1 ? "s" : ""}`;
  return data.unansweredCount > 0 ? `${verified} · ${data.unansweredCount} sans réponse` : verified;
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton width="100%" height={62} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_304px]">
        <Skeleton width="100%" height={288} />
        <Skeleton width="100%" height={288} />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Skeleton width="100%" height={316} />
        <Skeleton width="100%" height={316} />
      </div>
      <Skeleton width="100%" height={184} />
    </div>
  );
}

/** Dashboard content (Figma 218-1680) + real figures read from props (apps/api's stats, stock, reviews, top products) — never hardcoded. */
export function MerchantDashboardTemplate({
  profile,
  ordersSummary,
  lowStockCount,
  revenue,
  alertItems,
  nextReadyOrderId,
  topProducts,
  reviews,
  antiGaspi,
  now,
  isLoading,
  isError,
  onRetry,
  alertSettings,
  readinessCard,
}: MerchantDashboardTemplateProps) {
  const openingStatus = profile ? getOpeningStatus(profile.weeklyHours, now) : null;
  const scanHref = nextReadyOrderId ? routes.commercant.orderPickup(nextReadyOrderId) : `${routes.commercant.orders}?filtre=pret`;
  const changeLabel = formatRevenueChange(revenue.changePercent);

  return (
    <Container className="flex flex-col gap-6 py-6 xl:py-8">
      <MerchantPageHeader
        title="Tableau de bord"
        backHref={null}
        pill={openingStatus ? { label: openingStatus.label, tone: openingStatus.isOpen ? "success" : "danger" } : null}
      />

      {readinessCard}

      <AsyncSection isLoading={isLoading} isError={isError} onRetry={onRetry} skeleton={<DashboardSkeleton />}>
        {/* Greeting + store bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {profile && (
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 className="font-heading text-[28px] leading-10 font-semibold text-(--merchant-ink) sm:text-[32px]">Bonjour {profile.ownerFirstName}</h2>
              <p className="flex flex-wrap items-center gap-x-2 text-sm text-catalog-text-secondary">
                <span>{profile.storeName}</span>
                <span aria-hidden>•</span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="location" size={14} className="text-(--merchant-ink)" decorative />
                  {formatStoreLocation(profile.address)}
                </span>
              </p>
            </div>
          )}
          {/* The open/closed pill itself lives in the shell header (`MerchantPageHeader` pill). */}
          <Link
            href={`${routes.commercant.profile}#horaires`}
            className="inline-flex h-[38px] w-fit shrink-0 items-center border border-[#e0d2d0] bg-surface px-4 text-sm font-semibold text-catalog-success transition-colors hover:bg-catalog-chip"
          >
            Modifier les horaires
          </Link>
        </div>

        {/* Top metrics row */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_304px]">
          <section aria-label="Recettes du jour" className="flex flex-col bg-foreground-strong p-6 text-white">
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.06em] text-white/80 uppercase">
                <Icon name="credit-card" size={14} decorative />
                Recettes du jour
              </p>
              {changeLabel && (
                <span
                  className={`inline-flex h-6 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-white ${
                    (revenue.changePercent ?? 0) >= 0 ? "bg-catalog-success" : "bg-catalog-danger"
                  }`}
                >
                  {(revenue.changePercent ?? 0) >= 0 && <TrendIcon />}
                  {changeLabel}
                </span>
              )}
            </div>
            <p className="mt-6 font-heading text-[56px] leading-none font-bold tracking-[-0.02em] sm:mt-8 sm:text-[80px]">{formatPrice(revenue.totalRevenue)}</p>
            <div className="mt-6 grid grid-cols-2 gap-6 border-t border-white/15 pt-6 sm:mt-auto">
              <div className="flex flex-col gap-1.5">
                <p className="text-xs text-white/70">Commandes réalisées</p>
                <p className="font-heading text-[22px] leading-none font-bold">{revenue.completedOrderCount}</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <p className="text-xs text-white/70">Panier moyen</p>
                <p className="font-heading text-[22px] leading-none font-bold">{formatPrice(revenue.averageBasket)}</p>
              </div>
            </div>
          </section>

          <section aria-labelledby="dashboard-counter" className={`${CARD} flex flex-col p-6`}>
            <div className="flex items-center justify-between gap-2">
              <h3 id="dashboard-counter" className={CARD_TITLE}>
                Activité comptoir
              </h3>
              <span className="text-xs text-catalog-text-secondary">Aujourd&apos;hui</span>
            </div>
            {ordersSummary.toAccept > 0 && (
              <Link
                href={`${routes.commercant.orders}?filtre=a-preparer&etat=a-accepter`}
                className="mt-4 flex items-center gap-2 bg-catalog-danger/10 px-4 py-3 text-sm font-semibold text-catalog-danger hover:underline"
              >
                <span className="flex-1">
                  {ordersSummary.toAccept} nouvelle{ordersSummary.toAccept > 1 ? "s" : ""} commande{ordersSummary.toAccept > 1 ? "s" : ""} à accepter
                </span>
                <Icon name="arrow-right" size={16} decorative />
              </Link>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <CounterTile
                label="À préparer"
                value={ordersSummary.aPreparer}
                unit="colis"
                href={`${routes.commercant.orders}?filtre=a-preparer`}
                valueClassName="text-(--merchant-ink)"
              />
              <CounterTile
                label="Prêtes au retrait"
                value={ordersSummary.pret}
                unit="clients"
                href={`${routes.commercant.orders}?filtre=pret`}
                valueClassName="text-catalog-success"
              />
            </div>
            <div className="mt-4 flex flex-col gap-2.5 lg:mt-auto">
              <Link href={routes.commercant.orders} className={`${SOFT_BUTTON} flex h-[42px] items-center gap-2.5 px-4 text-sm font-semibold`}>
                <MerchantShellIcon name="receipt" size={18} aria-hidden />
                <span className="flex-1">Commandes du jour</span>
                <Icon name="arrow-right" size={16} decorative />
              </Link>
              <Link
                href={scanHref}
                className="flex h-11 items-center justify-center gap-2 bg-foreground px-4 text-sm font-semibold text-white shadow-[0_4px_10px_rgb(57_33_31/0.18)] transition-colors hover:bg-catalog-cta-hover"
              >
                <Icon name="qr-code" size={16} decorative />
                Scanner un retrait express
              </Link>
            </div>
          </section>
        </div>

        {/* Low stock + quick actions */}
        <div className="grid gap-6 md:grid-cols-2">
          <section aria-labelledby="dashboard-low-stock" className={`${CARD} flex flex-col p-6`}>
            <div className="flex items-center justify-between gap-3">
              <h3 id="dashboard-low-stock" className={`${CARD_TITLE} flex items-center gap-2`}>
                <Icon name="package" size={20} className="text-[#635f45]" decorative />
                Alerte stock bas
              </h3>
              {lowStockCount > 0 && (
                <span className="inline-flex h-5 items-center rounded-full bg-[#ffdad6] px-2.5 text-xs font-semibold text-[#bb5156]">
                  {plural(lowStockCount, "référence")}
                </span>
              )}
            </div>
            {alertItems.length === 0 ? (
              <p className="mt-4 flex-1 text-sm text-catalog-text-secondary">Aucun produit sous son seuil d&apos;alerte pour le moment.</p>
            ) : (
              <ul className="mt-4 flex flex-col">
                {alertItems.map((item) => (
                  <li key={item.id} className="border-b border-(--merchant-line-soft) last:border-b-0">
                    <Link href={routes.commercant.stockDetail(item.id)} className="flex items-center justify-between gap-3 py-3 hover:opacity-80">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-sm font-semibold text-(--merchant-ink)">{item.name}</span>
                        <span className="truncate text-xs text-catalog-text-secondary">
                          Reste : {item.stockQuantity} {item.stockUnit}
                        </span>
                      </span>
                      {item.lowStockThreshold != null && <span className="shrink-0 text-xs font-semibold text-(--merchant-ink)">Seuil : {item.lowStockThreshold}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link href={`${routes.commercant.stocks}?filtre=stock-bas`} className={`${SOFT_BUTTON} mt-4 inline-flex h-[38px] w-fit items-center gap-2 px-4 text-sm font-semibold`}>
              Gérer le réapprovisionnement
              <Icon name="chevron-right" size={16} decorative />
            </Link>
          </section>

          <section aria-labelledby="dashboard-actions" className={`${CARD} flex flex-col p-6`}>
            <h3 id="dashboard-actions" className={CARD_TITLE}>
              Actions rapides
            </h3>
            <div className="mt-4 flex flex-col gap-3">
              <QuickAction href={routes.commercant.stockNew} icon="plus" title="Ajouter un nouveau produit" subtitle="Mettre une nouveauté en rayon pour vos clients" />
              <QuickAction
                href={`${routes.commercant.stocks}?filtre=date-courte`}
                icon="tag"
                title="Lancer une vente flash date courte"
                subtitle={antiGaspiSubtitle(antiGaspi)}
              />
              <QuickAction
                href={routes.commercant.reviews}
                icon="star"
                title="Consulter les avis clients récents"
                subtitle={reviewsSubtitle(reviews)}
                trailing={
                  reviews.data && reviews.data.reviewCount > 0 ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-catalog-success">
                      <Icon name="star" size={14} decorative />
                      {formatRating(reviews.data.rating)}
                    </span>
                  ) : null
                }
              />
            </div>
          </section>
        </div>

        {/* Top products */}
        <section aria-labelledby="dashboard-top" className={`${CARD} p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="dashboard-top" className={CARD_TITLE}>
              Top Produits
            </h3>
            <span className="text-xs text-catalog-text-secondary">
              {topProducts.data && topProducts.data.days !== 7 ? `Meilleures ventes des ${topProducts.data.days} derniers jours` : "Meilleures ventes de la semaine"}
            </span>
          </div>
          {topProducts.isLoading ? (
            <div className="mt-4 grid gap-5 sm:grid-cols-3">
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} width="100%" height={90} />
              ))}
            </div>
          ) : topProducts.isError || !topProducts.data ? (
            <p className="mt-4 text-sm text-catalog-text-secondary">Les meilleures ventes n&apos;ont pas pu être chargées.</p>
          ) : topProducts.data.products.length === 0 ? (
            <p className="mt-4 text-sm text-catalog-text-secondary">Aucune vente sur les 7 derniers jours pour le moment.</p>
          ) : (
            <ol className="mt-4 grid gap-5 sm:grid-cols-3">
              {topProducts.data.products.map((product) => (
                <li key={product.productId}>
                  <Link href={routes.commercant.stockDetail(product.productId)} className="relative flex items-center gap-4 border border-[#ebdfde] bg-[#faf2f1] p-[13px] transition-colors hover:bg-catalog-chip">
                    <span className="absolute top-[13px] left-[13px] z-10 flex h-5 w-5 items-center justify-center rounded-full bg-surface text-[10px] font-bold text-(--merchant-ink) shadow-card">
                      {product.rank}
                    </span>
                    <span className="block w-16 shrink-0">
                      <ProductImage src={product.image.src} alt={product.image.alt} aspectRatio="1/1" sizes="64px" />
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-sm font-semibold text-(--merchant-ink)">{product.name}</span>
                      <span className="text-xs text-catalog-text-secondary">{formatUnitsSold(product.unitsSold)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      </AsyncSection>

      {alertSettings}
    </Container>
  );
}
