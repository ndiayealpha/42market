"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { UserDistance } from "@/src/components/atoms/UserDistance/UserDistance";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import type { CatalogScope } from "@/src/domain/catalog";
import type { StoreCatalogView } from "@/src/domain/store-catalog-filters";
import { getCompactOpeningLabel, hasOpeningHours, type StoreDetail } from "@/src/domain/store-detail";
import type { Category } from "@/src/domain/store-merchandising";
import { MaskIcon } from "@/src/features/home/MaskIcon";
import { usePickupTime } from "@/src/hooks/usePickupTime";
import { useToggleFavorite } from "@/src/hooks/useToggleFavorite";
import { formatNumber, formatRating } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { STORE_ICONS, aisleIconSrc } from "./aisle-icons";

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
  onOpenInfo: () => void;
}

/** The desktop layout's own reviews anchor (the mobile one keeps "avis-clients"). */
export const REVIEWS_ANCHOR = "avis-clients-ordinateur";

const FOCUS = "outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-mk-brown";

export function Glyph({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- static Figma glyph
  return <img src={src} alt="" width={16} height={16} className="size-4 shrink-0" />;
}

export function Count({ value, className }: { value?: number; className: string }) {
  if (!value) return null;
  return <span className={`rounded px-1.5 py-0.5 text-[10px] leading-4 font-bold text-white ${className}`}>{formatNumber(value)}</span>;
}

function Shortcut({ href, icon, active, children, count }: { href: string; icon: string; active: boolean; children: ReactNode; count?: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex w-full items-center justify-between gap-2 px-2 py-1.5 text-xs leading-4 ${active ? "bg-mk-butter font-semibold text-mk-brown" : "text-mk-ink hover:bg-mk-page"} ${FOCUS}`}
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

/** Figma "Aside — LEFT SIDEBAR": the store's identity card (Infos + favorite), the shortcuts, then the aisle tree. */
export function StoreSidebar({ store, now, isFavorite, aisles, isAislesLoading, scope, subcategory, view, dealsCount, newCount, onOpenInfo }: StoreSidebarProps) {
  const activeAisleId = scope.type === "rayon" ? scope.slug : undefined;
  const isWholeCatalog = scope.type === "all" && view === "tout";
  const rayons = routes.main.epicerieRayons(store.id);

  return (
    <aside aria-label={`${store.name} et ses rayons`} className="mk-type-native flex flex-col border border-mk-line/70 bg-white p-px">
      <StoreIdentityCard store={store} now={now} isFavorite={isFavorite} onOpenInfo={onOpenInfo} className="border-b border-mk-line/40" />

      <nav aria-label="Raccourcis de l'épicerie" className="flex flex-col gap-0.5 border-b border-mk-line/50 px-2 pt-2 pb-[9px]">
        <Shortcut href={routes.main.epicerieDetail(store.id)} icon="grid" active={isWholeCatalog}>
          Tout le rayon
        </Shortcut>
        <Shortcut href={routes.main.epicerieBonsPlans(store.id)} icon="percent" active={view === "bons-plans" && scope.type === "all"} count={<Count value={dealsCount} className="bg-mk-red" />}>
          Bons plans
        </Shortcut>
        <Shortcut href={`${rayons}?vue=nouveautes`} icon="sparkles" active={view === "nouveautes"} count={<Count value={newCount} className="bg-mk-sky-strong" />}>
          Nouveautés
        </Shortcut>
        <Shortcut href={`${rayons}?vue=meilleures-ventes`} icon="star" active={view === "meilleures-ventes"}>
          Meilleures ventes épicier
        </Shortcut>
      </nav>

      <nav aria-labelledby="store-aisles-title" className="flex flex-col gap-0.5 p-2">
        <p id="store-aisles-title" className="px-2 py-1 text-[10px] leading-4 font-bold tracking-[0.5px] text-mk-muted uppercase">
          Rayons de l&apos;épicerie
        </p>
        {isAislesLoading
          ? Array.from({ length: 8 }).map((_, index) => <Skeleton key={index} height={28} />)
          : aisles
              .filter((aisle) => aisle.variant !== "deals")
              .map((aisle) => {
                const isActive = aisle.id === activeAisleId;
                // On the bons-plans page the tree narrows the promotions (`?rayon=`), without sub-aisles.
                const isDeals = view === "bons-plans";
                const subcategories = isDeals ? [] : (aisle.subcategories ?? []);
                const aisleHref = isDeals ? `${routes.main.epicerieBonsPlans(store.id)}?rayon=${encodeURIComponent(aisle.id)}` : routes.main.epicerieRayon(store.id, aisle.id);
                return (
                  <div key={aisle.id} className="flex flex-col">
                    <Link
                      href={aisleHref}
                      aria-current={isActive && !subcategory ? "page" : undefined}
                      className={`flex w-full items-center justify-between gap-2 px-2 py-1.5 text-xs leading-4 ${isActive ? "bg-mk-page font-semibold text-mk-brown" : "text-mk-ink hover:bg-mk-page"} ${FOCUS}`}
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
