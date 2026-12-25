"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { UserDistance } from "@/src/components/atoms/UserDistance/UserDistance";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import type { CatalogScope } from "@/src/domain/catalog";
import type { StoreCatalogFilters, StoreCatalogView, StorePromoKind } from "@/src/domain/store-catalog-filters";
import { getCompactOpeningLabel, hasOpeningHours, type StoreDetail } from "@/src/domain/store-detail";
import type { Category } from "@/src/domain/store-merchandising";
import { MaskIcon } from "@/src/features/home/MaskIcon";
import { usePickupTime } from "@/src/hooks/usePickupTime";
import { useStoreAisleCounts, useStoreProductCount } from "@/src/hooks/useStoreProducts";
import { useToggleFavorite } from "@/src/hooks/useToggleFavorite";
import { formatNumber, formatRating } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { STORE_ICONS, aisleIconSrc } from "./aisle-icons";
import { Checkbox } from "./StoreFilterRail";

export interface StoreSidebarProps {
  store: StoreDetail;
  now: Date;
  isFavorite: boolean;
  aisles: Category[];
  isAislesLoading: boolean;
  scope: CatalogScope;
  subcategory?: string;
  view: StoreCatalogView;
  dealsCount?: number;
  newCount?: number;
  /** Bons-plans and nouveautés rails: the page's filters, whose promo kind and origins the rail shows (the page keeps the state). */
  filters: StoreCatalogFilters;
  onFiltersChange: (filters: StoreCatalogFilters) => void;
  /** The origins the "Origine des produits" group offers (nouveautés and bons-plans rails). */
  origins: string[];
  onOpenInfo: () => void;
}

/** The desktop layout's own reviews anchor (the mobile one keeps "avis-clients"). */
export const REVIEWS_ANCHOR = "avis-clients-ordinateur";

const FOCUS = "outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-mk-brown";
const SHORTCUTS_NAV = "flex flex-col gap-0.5 border-b border-mk-line/50 px-2 pt-2 pb-[9px]";
const ROW = "flex w-full items-center justify-between gap-2 px-2 py-1.5 text-xs leading-4";

export function Glyph({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- static Figma glyph
  return <img src={src} alt="" width={16} height={16} className="size-4 shrink-0" />;
}

/** A count pill: rounded on the aisle tree's shortcuts, square on the bons-plans and nouveautés rails (as in Figma). `className` carries its colors. */
export function Count({ value, className, square = false }: { value?: number; className: string; square?: boolean }) {
  if (!value) return null;
  return <span className={`${square ? "" : "rounded "}px-1.5 py-0.5 text-[10px] leading-4 font-bold ${className}`}>{formatNumber(value)}</span>;
}

function Shortcut({ href, icon, active, children, count }: { href: string; icon: string; active: boolean; children: ReactNode; count?: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`${ROW} ${active ? "bg-mk-butter font-semibold text-mk-brown" : "text-mk-ink hover:bg-mk-page"} ${FOCUS}`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Glyph src={`${STORE_ICONS}/${icon}.svg`} />
        <span className="truncate">{children}</span>
      </span>
      {count}
    </Link>
  );
}

export function AisleGlyph({ aisle }: { aisle: Category }) {
  const src = aisleIconSrc(aisle.id);
  if (src) return <Glyph src={src} />;
  if (aisle.image.src) return <Image src={aisle.image.src} alt="" width={16} height={16} className="size-4 shrink-0 object-cover" />;
  return <Glyph src={`${STORE_ICONS}/grid.svg`} />;
}

const RAIL_TITLE = "px-2 py-1 text-[10px] leading-4 font-bold tracking-[0.5px] text-mk-muted uppercase";
const BLOCK_TITLE = "text-[10px] leading-4 font-bold tracking-[0.5px] text-mk-muted uppercase";

/** The sidebar's navigation shortcuts (Tout le rayon, Bons plans, Nouveautés, Meilleures ventes) — each rail keeps the ones its own family doesn't already cover. */
function ShortcutLinks({ store, view, scope, dealsCount, newCount, only }: { store: StoreDetail; view: StoreCatalogView; scope: CatalogScope; dealsCount?: number; newCount?: number; only?: Array<"tout" | "bons-plans" | "nouveautes" | "meilleures-ventes"> }) {
  const rayons = routes.main.epicerieRayons(store.id);
  const shows = (name: NonNullable<typeof only>[number]) => !only || only.includes(name);
  return (
    <>
      {shows("tout") && (
        <Shortcut href={routes.main.epicerieDetail(store.id)} icon="grid" active={scope.type === "all" && view === "tout"}>
          Tout le rayon
        </Shortcut>
      )}
      {shows("bons-plans") && (
        <Shortcut href={routes.main.epicerieBonsPlans(store.id)} icon="percent" active={view === "bons-plans" && scope.type === "all"} count={<Count value={dealsCount} className="bg-mk-red text-white" />}>
          Bons plans
        </Shortcut>
      )}
      {shows("nouveautes") && (
        <Shortcut href={`${rayons}?vue=nouveautes`} icon="sparkles" active={view === "nouveautes" && scope.type === "all"} count={<Count value={newCount} className="bg-mk-sky-strong text-white" />}>
          Nouveautés
        </Shortcut>
      )}
      {shows("meilleures-ventes") && (
        <Shortcut href={`${rayons}?vue=meilleures-ventes`} icon="star" active={view === "meilleures-ventes"}>
          Meilleures ventes épicier
        </Shortcut>
      )}
    </>
  );
}

/** A row highlighted by its family's color when it is the page ("Toutes les promos", "Les nouveautés"), with the family's glyph and count. */
function FamilyRow({ href, active, activeClassName, icon, iconClassName, count, onClick, children }: { href: string; active: boolean; activeClassName: string; icon: string; iconClassName: string; count?: ReactNode; onClick?: () => void; children: ReactNode }) {
  return (
    <Link href={href} onClick={onClick} aria-current={active ? "page" : undefined} className={`${ROW} ${active ? `${activeClassName} font-semibold` : "text-mk-ink hover:bg-mk-page"} ${FOCUS}`}>
      <span className="flex min-w-0 items-center gap-2">
        <MaskIcon src={`${STORE_ICONS}/${icon}.svg`} size={16} className={iconClassName} />
        <span className="truncate">{children}</span>
      </span>
      {count}
    </Link>
  );
}

/** Bons-plans rail, "Type de promo": the promo kind the data can tell apart (Figma's "Lots & 1+1 offert" and "Paniers découverte" aren't modelled, so they're left out). */
const PROMO_KIND_ROWS: ReadonlyArray<{ kind: Exclude<StorePromoKind, "all">; label: string; icon: string; iconClassName: string; countClassName: string }> = [
  { kind: "flash", label: "Ventes Flash", icon: "bolt", iconClassName: "text-mk-red", countClassName: "text-mk-muted" },
  { kind: "anti-gaspi", label: "Anti-gaspi", icon: "leaf", iconClassName: "text-mk-forest", countClassName: "text-mk-forest" },
];

function PromoKindRow({ label, icon, iconClassName, countClassName, count, selected, onSelect }: { label: string; icon: string; iconClassName: string; countClassName: string; count?: number; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center justify-between gap-2 py-1.5 pr-4 pl-4 text-left text-xs leading-4 ${selected ? "bg-mk-red-soft font-semibold text-mk-brown" : "text-mk-ink hover:bg-mk-page"} ${FOCUS}`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <MaskIcon src={`${STORE_ICONS}/${icon}.svg`} size={16} className={iconClassName} />
        <span className="truncate">{label}</span>
      </span>
      {count !== undefined && <span className={`text-[10px] leading-4 ${countClassName}`}>{formatNumber(count)}</span>}
    </button>
  );
}

/** Figma "LEFT PERSISTENT RAIL — Filtres Promotions": the promo family (all, flash, anti-gaspi), then the other shortcuts. */
function DealsShortcuts({ store, scope, view, filters, onFiltersChange, dealsCount, newCount }: Pick<StoreSidebarProps, "store" | "scope" | "view" | "filters" | "onFiltersChange" | "dealsCount" | "newCount">) {
  const rayons = routes.main.epicerieRayons(store.id);
  const flashCount = useStoreProductCount(store.id, "promo", { promoKind: "flash" });
  const antiGaspiCount = useStoreProductCount(store.id, "promo", { promoKind: "anti-gaspi" });
  const counts = { flash: flashCount, "anti-gaspi": antiGaspiCount };
  const setKind = (promoKind: StorePromoKind) => onFiltersChange({ ...filters, promoKind });

  return (
    <nav aria-label="Raccourcis de l'épicerie" className={SHORTCUTS_NAV}>
      <FamilyRow
        href={routes.main.epicerieBonsPlans(store.id)}
        active={scope.type === "all" && filters.promoKind === "all"}
        activeClassName="bg-mk-red-soft text-mk-brown"
        icon="flame"
        iconClassName="text-mk-red"
        count={<Count value={dealsCount} className="bg-mk-red text-white" square />}
        onClick={() => setKind("all")}
      >
        Toutes les promos
      </FamilyRow>
      {PROMO_KIND_ROWS.map((row) => (
        <PromoKindRow key={row.kind} {...row} count={counts[row.kind]} selected={filters.promoKind === row.kind} onSelect={() => setKind(row.kind)} />
      ))}
      <FamilyRow href={`${rayons}?vue=nouveautes`} active={false} activeClassName="" icon="megaphone" iconClassName="text-[#2cb0ec]" count={<Count value={newCount} className="bg-mk-sky-strong text-white" square />}>
        <span className="font-semibold text-mk-sky-ink">Nouveautés</span>
      </FamilyRow>
      <ShortcutLinks store={store} view={view} scope={scope} only={["meilleures-ventes", "tout"]} />
    </nav>
  );
}

/** Figma "LEFT PERSISTENT RAIL — Filtres Nouveautés": the nouveautés row on top. Its "Arrivages du jour / semaine" and "Éditions terroir" rows aren't here: products carry no arrival date nor edition. */
function NewArrivalsShortcuts({ store, scope, view, dealsCount, newCount }: Pick<StoreSidebarProps, "store" | "scope" | "view" | "dealsCount" | "newCount">) {
  return (
    <nav aria-label="Raccourcis de l'épicerie" className={SHORTCUTS_NAV}>
      <FamilyRow
        href={`${routes.main.epicerieRayons(store.id)}?vue=nouveautes`}
        active={scope.type === "all"}
        activeClassName="bg-mk-sky-line text-mk-sky-ink"
        icon="megaphone"
        iconClassName={scope.type === "all" ? "text-mk-sky-ink" : "text-[#2cb0ec]"}
        count={<Count value={newCount} className={`${scope.type === "all" ? "bg-white text-mk-sky-ink" : "bg-mk-sky-strong text-white"}`} square />}
      >
        Les nouveautés
      </FamilyRow>
      <ShortcutLinks store={store} view={view} scope={scope} dealsCount={dealsCount} only={["tout", "bons-plans", "meilleures-ventes"]} />
    </nav>
  );
}

/** "Rayons en promotion" / "Rayons en arrivage": the aisles that hold some of the rail's products, with how many, each narrowing the list to that aisle. */
function RailAisles({ title, titleId, aisles, isAislesLoading, counts, hrefFor, activeAisleId, countClassName, labelOf }: { title: string; titleId: string; aisles: Category[]; isAislesLoading: boolean; counts?: Record<string, number>; hrefFor: (aisle: Category) => string; activeAisleId?: string; countClassName: string; labelOf: (aisle: Category) => string }) {
  const isLoading = isAislesLoading || counts === undefined;
  const tally = counts ?? {};
  const rows = isLoading ? [] : aisles.filter((aisle) => aisle.variant !== "deals" && (tally[aisle.id] ?? 0) > 0);
  if (!isLoading && rows.length === 0) return null;
  return (
    <nav aria-labelledby={titleId} className="flex flex-col gap-1 border-b border-mk-line/50 pt-2 pb-2.5">
      <p id={titleId} className={`${BLOCK_TITLE} px-2.5`}>
        {title}
      </p>
      <ul className="flex flex-col gap-px">
        {isLoading
          ? Array.from({ length: 5 }).map((_, index) => (
              <li key={index} className="px-2.5 py-1">
                <Skeleton height={16} />
              </li>
            ))
          : rows.map((aisle) => {
              const isActive = aisle.id === activeAisleId;
              return (
                <li key={aisle.id}>
                  <Link
                    href={hrefFor(aisle)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1 text-[11px] leading-4 ${isActive ? "bg-mk-page font-semibold text-mk-brown" : "text-mk-ink hover:bg-mk-page"} ${FOCUS}`}
                  >
                    <span className="truncate">{labelOf(aisle)}</span>
                    <span className={`text-[10px] leading-4 font-bold ${countClassName}`}>{formatNumber(tally[aisle.id])}</span>
                  </Link>
                </li>
              );
            })}
      </ul>
    </nav>
  );
}

/** "Origine des produits": the origins the aisle's products come from, ticked like the right rail's "Origine" group (same filter state). */
function OriginFilter({ filters, onFiltersChange, origins }: Pick<StoreSidebarProps, "filters" | "onFiltersChange" | "origins">) {
  if (origins.length === 0) return null;
  const toggle = (origin: string) =>
    onFiltersChange({ ...filters, origins: filters.origins.includes(origin) ? filters.origins.filter((value) => value !== origin) : [...filters.origins, origin] });
  return (
    <fieldset className="flex flex-col gap-2 px-2.5 pt-2 pb-2.5">
      <legend className={`${BLOCK_TITLE} float-left w-full`}>Origine des produits</legend>
      <div className="clear-both flex flex-col gap-[5px]">
        {origins.map((origin) => (
          <Checkbox key={origin} checked={filters.origins.includes(origin)} onChange={() => toggle(origin)} className="gap-[5px] text-[11px]">
            {origin}
          </Checkbox>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Figma "Aside — LEFT SIDEBAR" and its two "LEFT PERSISTENT RAIL" variants:
 * the store's identity card (Infos + favorite), then the shortcuts and the
 * aisle tree — or, on the bons-plans / nouveautés pages, that page's own
 * family of filters (promo kinds, aisles holding some, origins).
 */
export function StoreSidebar({ store, now, isFavorite, aisles, isAislesLoading, scope, subcategory, view, dealsCount, newCount, filters, onFiltersChange, origins, onOpenInfo }: StoreSidebarProps) {
  const activeAisleId = scope.type === "rayon" ? scope.slug : undefined;
  const isDeals = view === "bons-plans";
  const isNew = view === "nouveautes";
  const aisleCounts = useStoreAisleCounts(store.id, isDeals ? "promo" : "new", isDeals || isNew);

  return (
    <aside aria-label={`${store.name} et ses rayons`} className="mk-type-native flex flex-col border border-mk-line/70 bg-white p-px">
      <StoreIdentityCard store={store} now={now} isFavorite={isFavorite} onOpenInfo={onOpenInfo} className="border-b border-mk-line/40" />

      {isDeals ? (
        <>
          <DealsShortcuts store={store} scope={scope} view={view} filters={filters} onFiltersChange={onFiltersChange} dealsCount={dealsCount} newCount={newCount} />
          <RailAisles
            title="Rayons en promotion"
            titleId="store-promo-aisles-title"
            aisles={aisles}
            isAislesLoading={isAislesLoading}
            counts={aisleCounts}
            hrefFor={(aisle) => `${routes.main.epicerieBonsPlans(store.id)}?rayon=${encodeURIComponent(aisle.id)}`}
            activeAisleId={activeAisleId}
            countClassName="text-mk-red"
            labelOf={(aisle) => aisle.promoSectionTitle ?? aisle.label}
          />
          <OriginFilter filters={filters} onFiltersChange={onFiltersChange} origins={origins} />
        </>
      ) : isNew ? (
        <>
          <NewArrivalsShortcuts store={store} scope={scope} view={view} dealsCount={dealsCount} newCount={newCount} />
          <RailAisles
            title="Rayons en arrivage"
            titleId="store-new-aisles-title"
            aisles={aisles}
            isAislesLoading={isAislesLoading}
            counts={aisleCounts}
            hrefFor={(aisle) => `${routes.main.epicerieRayon(store.id, aisle.id)}?vue=nouveautes`}
            activeAisleId={activeAisleId}
            countClassName="text-[#0c4a6e]"
            labelOf={(aisle) => aisle.label}
          />
          <OriginFilter filters={filters} onFiltersChange={onFiltersChange} origins={origins} />
        </>
      ) : (
        <>
          <nav aria-label="Raccourcis de l'épicerie" className={SHORTCUTS_NAV}>
            <ShortcutLinks store={store} view={view} scope={scope} dealsCount={dealsCount} newCount={newCount} />
          </nav>

          <nav aria-labelledby="store-aisles-title" className="flex flex-col gap-0.5 p-2">
            <p id="store-aisles-title" className={RAIL_TITLE}>
              Rayons de l&apos;épicerie
            </p>
            {isAislesLoading
              ? Array.from({ length: 8 }).map((_, index) => <Skeleton key={index} height={28} />)
              : aisles
                  .filter((aisle) => aisle.variant !== "deals")
                  .map((aisle) => {
                    const isActive = aisle.id === activeAisleId;
                    const subcategories = aisle.subcategories ?? [];
                    const aisleHref = routes.main.epicerieRayon(store.id, aisle.id);
                    return (
                      <div key={aisle.id} className="flex flex-col">
                        <Link
                          href={aisleHref}
                          aria-current={isActive && !subcategory ? "page" : undefined}
                          className={`${ROW} ${isActive ? "bg-mk-page font-semibold text-mk-brown" : "text-mk-ink hover:bg-mk-page"} ${FOCUS}`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <AisleGlyph aisle={aisle} />
                            <span className="truncate">{aisle.label}</span>
                          </span>
                          {isActive && subcategories.length > 0 && <Glyph src={`${STORE_ICONS}/chevron-up.svg`} />}
                        </Link>
                        {isActive && subcategories.length > 0 && (
                          <ul className="flex flex-col gap-0.5 py-1 pr-1 pl-6">
                            <li>
                              <SubLink href={aisleHref} active={!subcategory}>
                                Tous les {aisle.label.toLowerCase()}
                              </SubLink>
                            </li>
                            {subcategories.map((name) => (
                              <li key={name}>
                                <SubLink href={`${aisleHref}?sous=${encodeURIComponent(name)}`} active={subcategory === name}>
                                  {name}
                                </SubLink>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
          </nav>
        </>
      )}
    </aside>
  );
}

/** The store's identity block (Figma "Vous achetez chez"): logo, status, rating and distance, pickup time, Infos and favorite. The sidebar's top on desktop, the page's header on phones. */
export function StoreIdentityCard({ store, now, isFavorite, onOpenInfo, className = "" }: { store: StoreDetail; now: Date; isFavorite: boolean; onOpenInfo: () => void; className?: string }) {
  const [imageFailed, setImageFailed] = useState(false);
  const toggleFavorite = useToggleFavorite("store");
  const pickupTime = usePickupTime();
  const status = getCompactOpeningLabel(store.openingHours, now);

  return (
      <div className={`flex flex-col gap-2 bg-mk-cocoa px-3 pt-3 pb-[13px] ${className}`}>
        <div className="flex items-center justify-between text-[10px] leading-[15px]">
          <span className="font-semibold text-mk-butter uppercase">Vous achetez chez</span>
          <Link href={routes.main.epiceries} className="text-mk-blush underline outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            Changer<span className="sr-only"> d&apos;épicerie</span>
          </Link>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative size-11 shrink-0 overflow-hidden border border-white/40 bg-white">
            {imageFailed || !store.image.src ? (
              <Image src="/logo-mark.svg" alt="" fill sizes="44px" quality={60} className="object-contain p-1.5" />
            ) : (
              <Image
                src={store.image.src}
                alt=""
                fill
                sizes="44px" quality={60}
                className={store.image.fit === "contain" ? "object-contain p-0.5" : "object-cover"}
                onError={() => setImageFailed(true)}
              />
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-base leading-5 font-bold break-words text-white">{store.name}</p>
            <p className="flex items-center gap-1 text-[10px] leading-[15px] font-semibold text-mk-butter">
              <span aria-hidden className={`size-1.5 shrink-0 ${status.isOpen ? "bg-mk-butter" : "bg-mk-red-soft"}`} />
              {status.label}
            </p>
            <p className="text-[10px] leading-[15px] text-mk-blush">
              {store.rating.reviewCount > 0 && (
                <a href={`#${REVIEWS_ANCHOR}`} className="outline-none hover:underline focus-visible:outline-2 focus-visible:outline-white">
                  <span aria-hidden>★ </span>
                  <span className="sr-only">Note </span>
                  {formatRating(store.rating.average)} ({formatNumber(store.rating.reviewCount)}
                  <span className="sr-only"> avis</span>)
                </a>
              )}
              <UserDistance to={store.coordinates}>
                {(distance) => (
                  <>
                    {store.rating.reviewCount > 0 && <span aria-hidden> · </span>}
                    {distance}
                  </>
                )}
              </UserDistance>
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/15 pt-[11px]">
          <span className="flex items-center gap-1 text-[10px] leading-[15px] text-mk-blush">
            {!hasOpeningHours(store.openingHours) ? (
              <span className="font-semibold text-mk-butter">Commande indisponible</span>
            ) : store.acceptsOrders === false ? (
              <span className="font-semibold text-mk-butter">Commandes en pause</span>
            ) : (
              <>
                <MaskIcon src={`${STORE_ICONS}/clock.svg`} size={12} />
                Retrait {pickupTime}
              </>
            )}
          </span>
          <span className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenInfo}
              aria-haspopup="dialog"
              className="flex h-7 items-center gap-1 bg-mk-butter px-2.5 text-[11px] leading-[16.5px] font-semibold text-mk-brown outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <MaskIcon src={`${STORE_ICONS}/info.svg`} size={14} />
              Infos<span className="sr-only"> sur {store.name}</span>
            </button>
            <button
              type="button"
              aria-pressed={isFavorite}
              aria-label={isFavorite ? `Retirer ${store.name} des favoris` : `Ajouter ${store.name} aux favoris`}
              onClick={() => toggleFavorite.mutate({ itemId: store.id, isFavorite: !isFavorite })}
              className="flex size-7 items-center justify-center rounded-full border border-white/40 bg-white outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <MaskIcon src={`/figma/home/store-heart${isFavorite ? "-filled" : ""}.svg`} size={14} className={isFavorite ? "text-mk-red" : "text-mk-brown"} />
            </button>
          </span>
        </div>
      </div>
  );
}

function SubLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`block px-2 py-1 text-[11px] leading-4 ${active ? "bg-mk-cocoa font-medium text-white" : "text-mk-ink hover:bg-mk-page"} ${FOCUS}`}
    >
      {children}
    </Link>
  );
}
