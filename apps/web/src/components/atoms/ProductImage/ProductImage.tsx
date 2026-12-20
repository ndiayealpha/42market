"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";

export interface ProductImageProps {
  src?: string;
  alt: string;
  /** e.g. "4/3", "1/1" — a CSS `aspect-ratio` value. Inline style, not a Tailwind class: it varies per consumer and isn't on a static scale, and a template-built `aspect-[...]` class wouldn't survive Tailwind's static scanner. */
  aspectRatio: string;
  /** The page's main image (LCP): preloaded from the document head and fetched first. One per page at most. */
  priority?: boolean;
  /** Visible on arrival but not the main image (e.g. the first row of a grid): loaded at once instead of lazily, without a preload. */
  eager?: boolean;
  sizes?: string;
  /** "contain" (deal cards on the "Bons plans par épiceries" page): the photo sits padded on a beige tile instead of filling/cropping it. Defaults to "cover" — every existing usage is unaffected. */
  fit?: "cover" | "contain";
  topLeft?: ReactNode;
  topRight?: ReactNode;
  bottomLeft?: ReactNode;
  bottomRight?: ReactNode;
  className?: string;
  /** Fires once the real image has actually painted — lets a caller (e.g. `ProductGallery`) show its own loading skeleton until then, without this atom taking an opinion on how that skeleton looks. */
  onLoad?: () => void;
  /** Fires when the image fails to load, in addition to (not instead of) this atom's own internal fallback — a caller showing a loading skeleton needs to know loading is over even when it ends in failure, not just on success. */
  onError?: () => void;
}

/** Small fixed-size images ("40px" … "128px") are encoded at quality 60: the difference can't be seen at that size, the bytes can. */
export function qualityForSizes(sizes: string): 60 | 75 {
  const match = /^(\d+)px$/.exec(sizes.trim());
  return match && Number(match[1]) <= 128 ? 60 : 75;
}

/** `next/image` + a neutral fallback (missing or broken `src`) + 4 overlay slots — the one image primitive for every product/store photo on this page. */
export function ProductImage({
  src,
  alt,
  aspectRatio,
  priority,
  eager,
  sizes = "100vw",
  fit = "cover",
  topLeft,
  topRight,
  bottomLeft,
  bottomRight,
  className = "",
  onLoad,
  onError,
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const showFallback = !src || failed;

  return (
    // The chip background doubles as the loading placeholder: the frame keeps its size (aspect ratio) and color until the photo arrives.
    <div className={`relative overflow-hidden bg-catalog-chip ${className}`} style={{ aspectRatio }}>
      {showFallback ? (
        <div className="flex h-full w-full items-center justify-center bg-catalog-chip">
          <Icon name="store" size={28} className="text-catalog-faint" />
        </div>
      ) : (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          quality={qualityForSizes(sizes)}
          preload={priority}
          fetchPriority={priority ? "high" : undefined}
          loading={priority || eager ? "eager" : undefined}
          className={fit === "contain" ? "object-contain p-3" : "object-cover"}
          onError={() => {
            setFailed(true);
            onError?.();
          }}
          onLoad={onLoad}
        />
      )}
      {topLeft && <div className="absolute top-2 left-2">{topLeft}</div>}
      {topRight && <div className="absolute top-2 right-2">{topRight}</div>}
      {bottomLeft && <div className="absolute bottom-2 left-2">{bottomLeft}</div>}
      {bottomRight && <div className="absolute right-2 bottom-2">{bottomRight}</div>}
    </div>
  );
}
