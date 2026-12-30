"use client";

import Image from "next/image";
import { type ReactNode, useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";

import { productPhotoClass } from "@/src/features/catalog/product-photo";
import { isOptimizableSrc } from "@/src/lib/images/image-src";

/** Real width of the storefront card (ProductTile), and the product page's 4:3 frame. */
const CARD_WIDTH = 184;
const PAGE_WIDTH = 288;
const PANEL_WIDTH = CARD_WIDTH + PAGE_WIDTH + 36;
const PANEL_HEIGHT = 260;
const GAP = 12;

/**
 * A catalogue thumbnail that, on hover or keyboard focus, shows the photo as
 * the site will: same frame and same fit as the storefront, so a cropped
 * photo shows. Floating in a portal: the tables scroll and would clip it.
 */
export function PhotoPreview({ src, name, children }: { src: string; name: string; children: ReactNode }) {
  const id = useId();
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  function show(target: HTMLElement) {
    const rect = target.getBoundingClientRect();
    const left = Math.min(rect.right + GAP, window.innerWidth - PANEL_WIDTH - GAP);
    const top = Math.min(rect.top, window.innerHeight - PANEL_HEIGHT - GAP);
    // No room beside the thumbnail (narrow screen): under it instead.
    setPosition(left < rect.right ? { top: rect.bottom + GAP, left: Math.max(GAP, left) } : { top: Math.max(GAP, top), left });
  }

  const open = position !== null;
  useEffect(() => {
    if (!open) return;
    const close = () => setPosition(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("scroll", close, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", close, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label={`Aperçu sur le site de la photo de « ${name} »`}
        aria-describedby={open ? id : undefined}
        onMouseEnter={(event) => show(event.currentTarget)}
        onMouseLeave={() => setPosition(null)}
        onFocus={(event) => show(event.currentTarget)}
        onBlur={() => setPosition(null)}
        className="shrink-0 cursor-zoom-in rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong"
      >
        {children}
      </button>
      {position &&
        createPortal(
          <div id={id} role="tooltip" className="pointer-events-none fixed z-50 rounded-xl border border-mk-line bg-white p-3 shadow-card" style={{ ...position, width: PANEL_WIDTH }}>
            <p className="mb-2 text-xs font-semibold text-mk-brown">Aperçu sur le site</p>
            <div className="flex items-start gap-3">
              <PreviewFrame src={src} width={CARD_WIDTH} aspect="aspect-square" caption="Carte produit" />
              <PreviewFrame src={src} width={PAGE_WIDTH} aspect="aspect-[4/3]" caption="Fiche produit" />
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

function PreviewFrame({ src, width, aspect, caption }: { src: string; width: number; aspect: string; caption: string }) {
  // Product photos carry no `fit` on the storefront (cards and product page alike): the default applies.
  const className = productPhotoClass(undefined);
  return (
    <figure style={{ width }}>
      <div className={`relative overflow-hidden rounded-lg bg-mk-page ${aspect}`}>
        {isOptimizableSrc(src) ? (
          <Image src={src} alt="" fill sizes={`${width}px`} className={className} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- remote source next/image can't fetch
          <img src={src} alt="" className={`absolute inset-0 h-full w-full ${className}`} />
        )}
      </div>
      <figcaption className="mt-1 text-[11px] text-mk-muted">{caption}</figcaption>
    </figure>
  );
}
