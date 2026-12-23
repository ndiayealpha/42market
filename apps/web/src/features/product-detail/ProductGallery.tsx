"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { Badge } from "@/src/components/atoms/Badge/Badge";
import { Chip } from "@/src/components/atoms/Chip/Chip";
import { FavoriteButton } from "@/src/components/atoms/FavoriteButton/FavoriteButton";
import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { freePickupLabel } from "@/src/domain/pickup-promise";
import type { ProductMedia } from "@/src/domain/product-detail";
import { useFavorites } from "@/src/hooks/useFavorites";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

import {
  ProductGalleryLightbox,
  type ProductGalleryLightboxSlide,
} from "./ProductGalleryLightbox";

export interface ProductGalleryProps {
  productId: string;
  productName: string;
  media: ProductMedia[];
  isBioCertified: boolean;
  bioCertificationCode?: string;
  /** Precomputed by the view model (`computeDiscountPercent`) — the gallery never does its own price math. */
  discountPercent?: number;
  isOutOfStock?: boolean;
  /** The free-pickup promise ("Retrait gratuit · express en N min…", from the platform rules) on the same row as the thumbnails (cahier de recette: "Retrait en boutique" on the same line as the miniatures). */
  showFreePickup?: boolean;
}

type GallerySlide = Extract<
  ProductMedia,
  { kind: "photo" } | { kind: "video" }
>;
type AuxMedia = Extract<ProductMedia, { kind: "document" } | { kind: "guide" }>;

const MAX_THUMBNAILS = 5;

const AUX_THUMBNAIL_ICON: Record<AuxMedia["kind"], IconName> = {
  document: "archive",
  guide: "help-circle",
};

function isGallerySlide(item: ProductMedia): item is GallerySlide {
  return item.kind === "photo" || item.kind === "video";
}

/** Packshot (the first real photo) opens the gallery — never a document/guide/video, falling back to the first slide of any kind if there's no photo at all. */
function firstGallerySlideIndex(media: ProductMedia[]): number {
  const photoIndex = media.findIndex((item) => item.kind === "photo");
  if (photoIndex !== -1) return photoIndex;
  return media.findIndex(isGallerySlide);
}

function thumbnailLabel(item: ProductMedia): string {
  switch (item.kind) {
    case "photo":
    case "video":
      return item.alt;
    case "document":
    case "guide":
      return item.label;
    default: {
      const exhaustive: never = item;
      throw new Error(
        `Unhandled product media kind: ${JSON.stringify(exhaustive)}`,
      );
    }
  }
}

/** The video's thumbnail always comes last, regardless of its position in `media` — every other item (photo, document, guide) keeps its original relative order. */
function orderThumbnails(
  media: ProductMedia[],
): { item: ProductMedia; index: number }[] {
  const indexed = media.map((item, index) => ({ item, index }));
  return [
    ...indexed.filter(({ item }) => item.kind !== "video"),
    ...indexed.filter(({ item }) => item.kind === "video"),
  ];
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * The P2 hero image + thumbnail rail, now with prev/next, a counter, a
 * lightbox and video support. `"use client"`: owns gallery state and its
 * own favorite toggle, same self-contained pattern as `ProductCard`.
 *
 * Layout (2026-11-19 UAT): main image, then a horizontal thumbnail row
 * underneath, at every breakpoint — desktop used to flip to a
 * "miniatures a gauche, grande image a droite" split via
 * `lg:flex-row-reverse`, dropped in favor of one consistent layout.
 * Figma "Détail produit": the thumbnails are a full-width row of bordered tiles.
 * Capped at `MAX_THUMBNAILS` so it's never a container that scrolls
 * (project rule: no list container scrolls internally).
 */
export function ProductGallery({
  productId,
  productName,
  media,
  isBioCertified,
  bioCertificationCode,
  discountPercent,
  isOutOfStock = false,
  showFreePickup = false,
}: ProductGalleryProps) {
  const rules = usePlatformRules();
  const pickupLabel = showFreePickup ? freePickupLabel(rules) : null;
  const { favoriteIds } = useFavorites();
  const isFavorite = favoriteIds.has(productId);
  const favoriteLabel = isFavorite
    ? `Retirer ${productName} des favoris`
    : `Ajouter ${productName} aux favoris`;

  const [activeIndex, setActiveIndex] = useState(() =>
    firstGallerySlideIndex(media),
  );
  const [initialIndex] = useState(activeIndex);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const thumbnailRefs = useRef<(HTMLButtonElement | null)[]>([]);
  /** The horizontal scroll-snap track: the finger drags the photos themselves; arrows, dots and thumbnails scroll it. */
  const trackRef = useRef<HTMLDivElement>(null);

  const gallerySlides = media
    .map((item, index) => ({ item, index }))
    .filter((entry): entry is { item: GallerySlide; index: number } =>
      isGallerySlide(entry.item),
    );
  const slidePosition =
    Math.max(
      gallerySlides.findIndex((slide) => slide.index === activeIndex),
      0,
    ) + 1;


  const thumbnails = orderThumbnails(media);
  const visibleThumbnails = thumbnails.slice(0, MAX_THUMBNAILS);
  const overflowCount = thumbnails.length - visibleThumbnails.length;

  function scrollToPosition(position: number, smooth: boolean) {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({
      left: position * track.clientWidth,
      behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto",
    });
  }

  /** Slides to `nextIndex` (a `media` index); `activeIndex` follows from the scroll position. */
  function changeActiveIndex(nextIndex: number, smooth = true) {
    const position = gallerySlides.findIndex((slide) => slide.index === nextIndex);
    if (position === -1) return;
    setActiveIndex(nextIndex);
    scrollToPosition(position, smooth);
  }

  function handleTrackScroll() {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const slide = gallerySlides[Math.round(track.scrollLeft / track.clientWidth)];
    if (slide && slide.index !== activeIndex) setActiveIndex(slide.index);
  }

  // Opens on the packshot even when it isn't the first slide (e.g. a video listed first).
  const initialPosition = gallerySlides.findIndex((slide) => slide.index === initialIndex);
  useEffect(() => {
    if (initialPosition > 0) scrollToPosition(initialPosition, false);
  }, [initialPosition]);

  function stepSlide(direction: 1 | -1) {
    if (gallerySlides.length <= 1) return;
    const currentPosition = gallerySlides.findIndex(
      (slide) => slide.index === activeIndex,
    );
    const nextPosition =
      (currentPosition + direction + gallerySlides.length) %
      gallerySlides.length;
    changeActiveIndex(gallerySlides[nextPosition].index);
  }

  function handleThumbnailActivate(
    entry: { item: ProductMedia; index: number },
    isOverflowSlot: boolean,
  ) {
    if (isOverflowSlot) {
      setLightboxOpen(true);
      return;
    }
    if (isGallerySlide(entry.item)) {
      changeActiveIndex(entry.index);
    } else {
      // A document/guide opens its real file — never an "à venir" placeholder.
      window.open(entry.item.href, "_blank", "noopener,noreferrer");
    }
  }

  function handleThumbnailKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    position: number,
  ) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const nextPosition =
      (position + direction + visibleThumbnails.length) %
      visibleThumbnails.length;
    thumbnailRefs.current[nextPosition]?.focus();
  }

  const hasTopLeftBadges =
    isOutOfStock || isBioCertified || discountPercent != null;
  const lightboxSlides: ProductGalleryLightboxSlide[] = gallerySlides.map(
    ({ item }) =>
      item.kind === "photo"
        ? { kind: "photo", src: item.src, alt: item.alt }
        : { kind: "video", src: item.src, alt: item.alt, poster: item.poster },
  );
  const lightboxActiveIndex = Math.max(
    gallerySlides.findIndex((slide) => slide.index === activeIndex),
    0,
  );

  return (
    <div
      role="group"
      aria-roledescription="carrousel"
      aria-label={`Galerie photo : ${productName}`}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-col gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="group relative overflow-hidden rounded-2xl border border-mk-line">
            <div
              ref={trackRef}
              onScroll={handleTrackScroll}
              className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              style={{ aspectRatio: "4/3" }}
            >
              {gallerySlides.length === 0 && (
                <ProductImage src={undefined} alt={productName} aspectRatio="4/3" className="w-full shrink-0" />
              )}
              {gallerySlides.map(({ item, index }, position) => (
                <div
                  key={`${item.kind}-${index}`}
                  role="group"
                  aria-roledescription="diapositive"
                  aria-label={`${position + 1} sur ${gallerySlides.length}`}
                  aria-hidden={index !== activeIndex || undefined}
                  className="relative w-full shrink-0 snap-center snap-always"
                >
                  {item.kind === "video" ? (
                    <video
                      src={item.src}
                      poster={item.poster}
                      controls
                      playsInline
                      preload="none"
                      className="h-full w-full bg-catalog-chip object-cover"
                    />
                  ) : (
                    <ProductImage
                      src={item.src}
                      alt={item.alt}
                      aspectRatio="4/3"
                      // Only the photo the page opens on is the LCP; the others load lazily as the visitor slides.
                      priority={index === initialIndex}
                      sizes="(min-width: 1024px) 50vw, 100vw"
                    />
                  )}
                </div>
              ))}
            </div>

            {hasTopLeftBadges && (
              <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1.5">
                {isOutOfStock && (
                  <Chip tone="danger" size="sm" className="font-bold">
                    Indisponible
                  </Chip>
                )}
                {isBioCertified && (
                  <Badge color="success" uppercase={false}>
                    {bioCertificationCode
                      ? `Bio • ${bioCertificationCode}`
                      : "Bio"}
                  </Badge>
                )}
                {discountPercent != null && (
                  <span className="bg-mk-red px-2 py-0.5 text-xs font-bold text-white">
                    -{discountPercent}%
                  </span>
                )}
              </div>
            )}

            <div className="absolute right-2 top-2 flex flex-col items-end gap-2">
              <FavoriteButton
                itemId={productId}
                isFavorite={isFavorite}
                label={favoriteLabel}
                kind="product"
                className="relative z-10"
              />
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Agrandir l'image"
                className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full bg-surface/90 shadow-[0_1px_4px_rgba(0,0,0,0.15)] backdrop-blur-sm"
              >
                <Icon
                  name="zoom-in"
                  size={14}
                  className="text-muted-foreground"
                  decorative
                />
              </button>
            </div>

            {gallerySlides.length > 1 && (
              <>
                <span
                  aria-hidden
                  className="absolute bottom-2 right-2 hidden rounded-full bg-foreground-strong/70 px-2 py-0.5 text-xs font-semibold text-white sm:block"
                >
                  {slidePosition}/{gallerySlides.length}
                </span>
                <div className="absolute left-2 top-1/2 hidden -translate-y-1/2 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none sm:block lg:opacity-0">
                  <IconButton
                    icon="chevron-left"
                    size="md"
                    bg="var(--color-surface)"
                    fg="var(--color-foreground-strong)"
                    ariaLabel="Image précédente"
                    onClick={() => stepSlide(-1)}
                    className="shadow-[0_2px_6px_rgba(0,0,0,0.12)]"
                  />
                </div>
                <div className="absolute right-2 top-1/2 hidden -translate-y-1/2 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none sm:block lg:opacity-0">
                  <IconButton
                    icon="chevron-right"
                    size="md"
                    bg="var(--color-surface)"
                    fg="var(--color-foreground-strong)"
                    ariaLabel="Image suivante"
                    onClick={() => stepSlide(1)}
                    className="shadow-[0_2px_6px_rgba(0,0,0,0.12)]"
                  />
                </div>
                <div aria-live="polite" className="sr-only">
                  {`Image ${slidePosition} sur ${gallerySlides.length}`}
                </div>
              </>
            )}
          </div>

          {gallerySlides.length > 1 && (
            <div
              role="tablist"
              aria-label="Pages de la galerie"
              className="flex items-center justify-center gap-1.5 sm:hidden"
            >
              {gallerySlides.map((slide, position) => (
                <button
                  key={slide.index}
                  type="button"
                  role="tab"
                  aria-label={`Image ${position + 1} sur ${gallerySlides.length}`}
                  aria-selected={slide.index === activeIndex}
                  onClick={() => changeActiveIndex(slide.index)}
                  className={`h-2 rounded-full transition-all motion-reduce:transition-none ${
                    slide.index === activeIndex
                      ? "w-6 bg-foreground-strong"
                      : "w-2 bg-dot-idle"
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {(thumbnails.length > 1 || pickupLabel) && (
          <div className="flex flex-row flex-nowrap items-center justify-between gap-2">
            {thumbnails.length > 1 && (
              <div
                role="group"
                aria-label="Autres vues du produit"
                className="grid flex-1 grid-cols-5 gap-3"
              >
                {visibleThumbnails.map((entry, position) => {
              const { item, index } = entry;
              const isOverflowSlot =
                overflowCount > 0 && position === visibleThumbnails.length - 1;
              const isActivePhoto =
                isGallerySlide(item) && index === activeIndex;

              return (
                <button
                  key={`${item.kind}-${index}`}
                  ref={(node) => {
                    thumbnailRefs.current[position] = node;
                  }}
                  type="button"
                  aria-pressed={
                    isGallerySlide(item) ? isActivePhoto : undefined
                  }
                  aria-current={isActivePhoto ? "true" : undefined}
                  aria-label={
                    isOverflowSlot
                      ? `Voir ${overflowCount} photo${overflowCount > 1 ? "s" : ""} de plus`
                      : thumbnailLabel(item)
                  }
                  onClick={() => handleThumbnailActivate(entry, isOverflowSlot)}
                  onKeyDown={(event) => handleThumbnailKeyDown(event, position)}
                  className={`relative h-20 w-full overflow-hidden rounded-xl border ${
                    isActivePhoto
                      ? "border-2 border-mk-ink"
                      : "border-mk-line opacity-70 hover:opacity-100"
                  }`}
                >
                  {item.kind === "photo" && (
                    <Image
                      src={item.src}
                      alt=""
                      aria-hidden
                      fill
                      sizes="140px" quality={60}
                      className="object-cover"
                    />
                  )}
                  {item.kind === "video" && (
                    <>
                      <Image
                        src={item.poster}
                        alt=""
                        aria-hidden
                        fill
                        sizes="140px" quality={60}
                        className="object-cover"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-foreground-strong/30">
                        <Icon
                          name="play"
                          size={20}
                          className="text-white"
                          decorative
                        />
                      </span>
                    </>
                  )}
                  {(item.kind === "document" || item.kind === "guide") && (
                    <span className="flex h-full w-full items-center justify-center bg-catalog-chip">
                      <Icon
                        name={AUX_THUMBNAIL_ICON[item.kind]}
                        size={20}
                        className="text-catalog-faint"
                        decorative
                      />
                    </span>
                  )}
                  {isOverflowSlot && (
                    <span
                      aria-hidden
                      className="absolute inset-0 flex items-center justify-center bg-foreground-strong/60 text-sm font-bold text-white"
                    >
                      +{overflowCount}
                    </span>
                  )}
                </button>
              );
                })}
              </div>
            )}
            {pickupLabel && (
              <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5 text-right text-xs font-semibold text-success">
                <Icon name="check-circle" size={14} className="shrink-0 text-success" decorative />
                {pickupLabel}
              </span>
            )}
          </div>
        )}
      </div>

      <ProductGalleryLightbox
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        slides={lightboxSlides}
        activeIndex={lightboxActiveIndex}
        onNavigate={(index) => changeActiveIndex(gallerySlides[index].index, false)}
        productName={productName}
      />
    </div>
  );
}
