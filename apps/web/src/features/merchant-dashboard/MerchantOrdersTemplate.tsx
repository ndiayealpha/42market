import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import { SearchInput } from "@/src/components/molecules/SearchInput/SearchInput";
import {
  closedOrderLabel,
  computeOrderedTotal,
  computeOrderTotal,
  computePackingProgress,
  formatOrderDayTime,
  merchantPaymentLabel,
  ORDER_FILTER_CONFIG,
  pluralize,
  type MerchantOrder,
  type OrderFilter,
  type OrderFilterCounts,
} from "@/src/domain/merchant-orders";
import { formatPrice, formatRelativeTime, formatTime } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderCard } from "./MerchantOrderCard";
import { MerchantOrderIcon } from "./MerchantOrderIcons";
import { MerchantOrderRowMenu } from "./MerchantOrderRowMenu";
import { MerchantButtonLink, MerchantPanel, OrderAvatar, OrderPill, OrderStatusCell } from "./MerchantOrderUi";
import { MerchantPageHeader, MerchantHeaderPill } from "./MerchantPageHeader";
import { MerchantOrdersPagination } from "./MerchantOrdersPagination";

export interface MerchantOrdersTemplateProps {
  /** The current page. */
  orders: MerchantOrder[];
  /** Every order matching the chip, the search and the filters panel. */
  totalCount: number;
  counts: OrderFilterCounts;
  activeFilter: OrderFilter;
  getFilterHref: (filter: OrderFilter) => string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  /** Opens the filters panel; `activeFilterCount` = panel filters in use (badge). */
  onOpenFilters: () => void;
  activeFilterCount: number;
  /** The same tab without the panel's filters (offered when nothing matches). */
  clearFiltersHref: string;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  now: Date;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

const SKELETON_KEYS = ["skeleton-1", "skeleton-2", "skeleton-3", "skeleton-4"];
const FILTERS = Object.keys(ORDER_FILTER_CONFIG) as OrderFilter[];

/** The line under the page title — real counts from the shop-wide stats. */
function subtitle(filter: OrderFilter, counts: OrderFilterCounts) {
  switch (filter) {
    case "toutes":
      return { lead: "Click & Collect en direct", strong: pluralize(counts["a-preparer"] + counts.pret, "commande"), tail: "en cours" };
    case "a-preparer":
      return { lead: "À préparer avant le retrait", strong: pluralize(counts["a-preparer"], "commande"), tail: "en attente" };
    case "pret":
      return { lead: "En attente de retrait client", strong: pluralize(counts.pret, "commande"), tail: counts.pret > 1 ? "prêtes en rayon" : "prête en rayon" };
    case "termine":
      return { lead: "Historique des retraits effectués", strong: pluralize(counts.termine, "commande"), tail: counts.termine > 1 ? "clôturées" : "clôturée" };
  }
}

const TH = "px-6 py-6 text-left text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted";
const TD = "px-6 py-4 align-middle";

function OrderIdentity({ order }: { order: MerchantOrder }) {
  return (
    <div className="flex items-center gap-3">
      <OrderAvatar name={order.customerName} />
      <div className="min-w-0">
        <Link href={routes.commercant.orderDetail(order.id)} className="flex items-center gap-1 font-heading text-[15px] font-semibold leading-5 text-foreground-strong hover:underline">
          {order.customerName}
          {order.isUrgent && <Icon name="timer" size={14} decorative={false} aria-label="Urgent" role="img" className="text-catalog-danger" />}
        </Link>
        <p className={`text-xs ${order.isUrgent ? "font-semibold text-catalog-danger" : "text-ink-muted"}`}>#{order.number}</p>
      </div>
    </div>
  );
}

function ArticlesCell({ order }: { order: MerchantOrder }) {
  const progress = computePackingProgress(order);
  const label = order.status === "en-preparation" ? `${progress.packed} / ${pluralize(progress.total, "article")}` : pluralize(order.items.length, "article");
  return (
    <div className="flex items-center gap-2 text-sm text-foreground">
      {order.status === "pret" ? (
        <Icon name="check-circle" size={16} decorative className="shrink-0 text-catalog-success" />
      ) : (
        <Icon name="basket" size={16} decorative className="shrink-0 text-ink-muted" />
      )}
      <span>
        {label}
        {order.paymentMethod === "ONLINE" && <span className="block text-xs text-ink-muted">{merchantPaymentLabel(order)}</span>}
      </span>
    </div>
  );
}

function TimeCell({ order, now }: { order: MerchantOrder; now: Date }) {
  const isOpen = order.status === "a-accepter" || order.status === "a-preparer" || order.status === "en-preparation" || order.status === "pret";
  let main: string;
  if (order.status === "pret") main = `Retrait ${formatTime(order.pickupAtIso)}`;
  else if (isOpen) main = `Prévu ${formatTime(order.pickupAtIso)}`;
  else if (order.closedAtIso) main = `${order.status === "termine" ? "Retiré" : "Clôturée"} ${formatOrderDayTime(order.closedAtIso, now).toLowerCase()}`;
  else main = `Retrait ${formatTime(order.pickupAtIso)}`;
  return (
    <div className="text-xs leading-4">
      {isOpen && <p className="text-ink-muted">{formatRelativeTime(order.receivedAtIso, now)}</p>}
      <p className={isOpen ? `font-semibold ${order.status === "pret" ? "text-catalog-success" : "text-foreground-strong"}` : "text-ink-muted"}>{main}</p>
    </div>
  );
}

function AmountCell({ order }: { order: MerchantOrder }) {
  if (order.status === "refuse") return <span className="text-base font-semibold text-ink-muted line-through">{formatPrice(computeOrderedTotal(order))}</span>;
  return <span className="font-heading text-base font-bold text-foreground-strong">{formatPrice(computeOrderTotal(order))}</span>;
}

function PrimaryAction({ order }: { order: MerchantOrder }) {
  switch (order.status) {
    case "a-accepter":
      return (
        <MerchantButtonLink href={routes.commercant.orderDetail(order.id)} tone="dark" size="sm" icon={<MerchantOrderIcon name="check" size={14} />}>
          Accepter
        </MerchantButtonLink>
      );
    case "a-preparer":
      return (
        <MerchantButtonLink href={routes.commercant.orderDetail(order.id)} tone="dark" size="sm" icon={<Icon name="package" size={14} decorative />}>
          Préparer
        </MerchantButtonLink>
      );
    case "en-preparation":
      return (
        <MerchantButtonLink href={routes.commercant.orderPacking(order.id)} tone="soft" size="sm" icon={<Icon name="play" size={12} decorative />}>
          Continuer
        </MerchantButtonLink>
      );
    case "pret":
      return (
        <MerchantButtonLink href={routes.commercant.orderPickup(order.id)} tone="success" size="sm" icon={<MerchantOrderIcon name="check" size={14} />}>
          Valider la remise
        </MerchantButtonLink>
      );
    case "termine":
      return (
        <MerchantButtonLink href={routes.commercant.orderReceipt(order.id)} tone="soft" size="sm" icon={<MerchantOrderIcon name="receipt" size={14} />}>
          Reçu
        </MerchantButtonLink>
      );
    case "refuse":
      return (
        <Link href={routes.commercant.orderDetail(order.id)} className="text-sm text-ink-muted hover:underline">
          Clôturée
        </Link>
      );
  }
}

/** Desktop table — the columns change with the chip, like the Figma frames (all / to prepare / closed). */
function OrdersTable({ orders, filter, now }: { orders: MerchantOrder[]; filter: OrderFilter; now: Date }) {
  const isClosedList = filter === "termine";
  const isPrepList = filter === "a-preparer";
  return (
    <table className="w-full border-collapse">
      <thead className="bg-auth-input-tint">
        <tr>
          <th scope="col" className={TH}>
            Client / Commande
          </th>
          <th scope="col" className={TH}>
            Statut
          </th>
          {isClosedList ? (
            <th scope="col" className={TH}>
              Remise / clôture
            </th>
          ) : isPrepList ? (
            <>
              <th scope="col" className={TH}>
                Articles
              </th>
              <th scope="col" className={TH}>
                Retrait prévu
              </th>
              <th scope="col" className={TH}>
                Enregistré
              </th>
            </>
          ) : (
            <>
              <th scope="col" className={TH}>
                Détails articles
              </th>
              <th scope="col" className={TH}>
                Horaire / temps
              </th>
            </>
          )}
          {!isPrepList && (
            <th scope="col" className={`${TH} text-right`}>
              Montant
            </th>
          )}
          <th scope="col" className={`${TH} text-right`}>
            Actions
          </th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => (
          <tr key={order.id} className={order.isUrgent ? "bg-catalog-danger/5" : ""}>
            <td className={TD}>
              <OrderIdentity order={order} />
            </td>
            <td className={TD}>
              {isPrepList && order.isUrgent ? (
                <OrderPill tone="danger" icon={<MerchantOrderIcon name="warning" size={12} />} className="uppercase">
                  Urgent
                </OrderPill>
              ) : isClosedList && order.status === "termine" ? (
                <OrderPill tone="done" icon={<Icon name="check-circle" size={14} decorative />}>
                  Terminé
                </OrderPill>
              ) : isClosedList && order.status === "refuse" ? (
                <OrderPill tone="danger">{closedOrderLabel(order)}</OrderPill>
              ) : (
                <OrderStatusCell order={order} />
              )}
            </td>
            {isClosedList ? (
              <td className={`${TD} text-[15px] text-foreground`}>{order.closedAtIso ? formatOrderDayTime(order.closedAtIso, now) : "—"}</td>
            ) : isPrepList ? (
              <>
                <td className={`${TD} text-[15px] font-semibold text-foreground-strong`}>{pluralize(order.items.length, "article")}</td>
                <td className={`${TD} text-[15px] ${order.isUrgent ? "font-semibold text-catalog-danger" : "text-foreground"}`}>{formatTime(order.pickupAtIso)}</td>
                <td className={`${TD} text-xs ${order.isUrgent ? "text-catalog-danger" : "text-ink-muted"}`}>{formatRelativeTime(order.receivedAtIso, now)}</td>
              </>
            ) : (
              <>
                <td className={TD}>
                  <ArticlesCell order={order} />
                </td>
                <td className={TD}>
                  <TimeCell order={order} now={now} />
                </td>
              </>
            )}
            {!isPrepList && (
              <td className={`${TD} text-right`}>
                <AmountCell order={order} />
              </td>
            )}
            <td className={`${TD} text-right`}>
              <div className="flex items-center justify-end gap-2">
                {isPrepList ? (
                  <MerchantButtonLink
                    href={order.status === "en-preparation" ? routes.commercant.orderPacking(order.id) : routes.commercant.orderDetail(order.id)}
                    tone={order.isUrgent || order.status === "a-accepter" ? "dark" : "outline"}
                    size="sm"
                    className="border-foreground-strong"
                  >
                    {order.status === "en-preparation" ? "Continuer" : order.status === "a-accepter" ? "Accepter" : "Détails"}
                  </MerchantButtonLink>
                ) : (
                  <PrimaryAction order={order} />
                )}
                {!isClosedList && !isPrepList && <MerchantOrderRowMenu order={order} />}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function MerchantOrdersTemplate({
  orders,
  totalCount,
  counts,
  activeFilter,
  getFilterHref,
  searchValue,
  onSearchChange,
  onOpenFilters,
  activeFilterCount,
  clearFiltersHref,
  page,
  pageSize,
  onPageChange,
  now,
  isLoading,
  isError,
  onRetry,
}: MerchantOrdersTemplateProps) {
  const title = ORDER_FILTER_CONFIG[activeFilter].pageTitle;
  const line = subtitle(activeFilter, counts);
  const isReadyList = activeFilter === "pret";
  const hasQuery = searchValue.trim() !== "" || activeFilterCount > 0;

  return (
    <div className="flex flex-col gap-6 px-4 py-6 sm:px-6 xl:px-0 xl:py-8">
      <MerchantPageHeader title={title} backHref={null} hideTitle>
        <SearchInput
          id="merchant-orders-search"
          variant="merchant-header"
          defaultValue={searchValue}
          onDebouncedChange={onSearchChange}
          label="Rechercher une commande, client, n°…"
          placeholder="Rechercher une commande, client, n°…"
          className="w-full max-w-[468px]"
        />
        <button
          type="button"
          onClick={onOpenFilters}
          aria-label={activeFilterCount > 0 ? `Filtres des commandes (${activeFilterCount} actif${activeFilterCount > 1 ? "s" : ""})` : "Filtres des commandes"}
          className="relative flex h-[46px] w-9 shrink-0 items-center justify-center border border-(--merchant-line) bg-auth-input-tint text-foreground hover:bg-catalog-chip"
        >
          <Icon name="sliders" size={18} decorative />
          {activeFilterCount > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-catalog-danger px-1 text-[10px] font-bold text-white">{activeFilterCount}</span>
          )}
        </button>
      </MerchantPageHeader>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-heading text-[28px] font-bold leading-tight text-(--merchant-ink) md:text-[32px]">{title}</h2>
            {activeFilter === "toutes" && <MerchantHeaderPill label="Direct" />}
          </div>
          <p className="text-[15px] text-ink-muted">
            {line.lead} • <strong className="font-semibold text-foreground-strong">{line.strong}</strong> {line.tail}
          </p>
        </div>
        {activeFilter !== "termine" && (
          <MerchantButtonLink
            href={routes.commercant.pickup}
            tone={isReadyList ? "cream" : "dark"}
            size="lg"
            icon={<Icon name="qr-code" size={18} decorative />}
            className="h-11 text-[15px]"
          >
            {isReadyList ? "Scanner code retrait" : "Scanner un retrait client"}
          </MerchantButtonLink>
        )}
      </div>

      <nav aria-label="Filtrer les commandes" className="flex gap-2.5 overflow-x-auto border-b border-(--merchant-line) pb-4">
        {FILTERS.map((filter) => {
          const isActive = filter === activeFilter;
          return (
            <Link
              key={filter}
              href={getFilterHref(filter)}
              aria-current={isActive ? "page" : undefined}
              className={`flex h-[38px] shrink-0 items-center gap-2.5 border px-4 text-[15px] ${
                isActive ? "border-foreground-strong bg-foreground-strong font-semibold text-white" : "border-(--merchant-line) bg-catalog-chip text-foreground hover:bg-catalog-chip-hover"
              }`}
            >
              {ORDER_FILTER_CONFIG[filter].label}
              <span
                className={`flex h-5 min-w-7 items-center justify-center rounded-full px-1.5 text-xs font-semibold ${
                  isActive ? "bg-catalog-badge-cream text-foreground-strong" : filter === "a-preparer" ? "bg-foreground text-white" : "bg-surface text-foreground"
                }`}
              >
                {counts[filter]}
              </span>
            </Link>
          );
        })}
      </nav>

      <AsyncSection
        isLoading={isLoading}
        isError={isError}
        onRetry={onRetry}
        skeleton={
          <div className="flex flex-col gap-3">
            {SKELETON_KEYS.map((key) => (
              <Skeleton key={key} width="100%" height={88} radius="md" />
            ))}
          </div>
        }
      >
        {orders.length === 0 ? (
          <MerchantPanel className="py-6">
            <EmptyState
              icon="archive"
              className="mx-6 rounded-none"
              title={hasQuery ? "Aucune commande ne correspond à cette recherche ou à ces filtres." : "Aucune commande dans cet onglet pour le moment."}
              action={
                activeFilterCount > 0 ? (
                  <MerchantButtonLink href={clearFiltersHref} tone="soft" size="sm">
                    Retirer les filtres
                  </MerchantButtonLink>
                ) : undefined
              }
            />
          </MerchantPanel>
        ) : isReadyList ? (
          <div className="flex flex-col gap-4">
            {orders.map((order) => (
              <MerchantOrderCard key={order.id} order={order} now={now} />
            ))}
            <MerchantOrdersPagination page={page} pageSize={pageSize} totalCount={totalCount} shownCount={orders.length} onPageChange={onPageChange} />
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3 md:hidden">
              {orders.map((order) => (
                <MerchantOrderCard key={order.id} order={order} now={now} />
              ))}
              <MerchantOrdersPagination page={page} pageSize={pageSize} totalCount={totalCount} shownCount={orders.length} onPageChange={onPageChange} />
            </div>
            <MerchantPanel className="hidden overflow-x-auto border border-(--merchant-line-soft) md:block">
              <OrdersTable orders={orders} filter={activeFilter} now={now} />
              <div className="px-6 py-4">
                <MerchantOrdersPagination page={page} pageSize={pageSize} totalCount={totalCount} shownCount={orders.length} onPageChange={onPageChange} />
              </div>
            </MerchantPanel>
          </>
        )}
      </AsyncSection>
    </div>
  );
}
