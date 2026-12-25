"use client";

import type { HomePromoDesign } from "@42markets/contracts";
import Image from "next/image";
import { useState } from "react";

import type { HomePromoTileItem } from "@/src/domain/home-promos";

import { PromoShape } from "./PromoShape";
import { PromoTileLink, PromoTileTarget } from "./PromoTileParts";
import { PROMO_DESIGNS } from "./promo-designs";

/** One of the Figma "Bannières" models at the tile's 332×166: image on the right, or a decorative shape. */
export function DesignedPromoTile({ item, design, size, preview, clone }: { item: HomePromoTileItem; design: HomePromoDesign; size: { width: number; height: number }; preview: boolean; clone?: boolean }) {
  const spec = PROMO_DESIGNS[design];
  const [imageFailed, setImageFailed] = useState(false);
  const media = !spec.shape && !imageFailed ? item.media : undefined;
  // The whole tile is one link (see PromoTileLink): the visible button is only its label.
  const linked = !preview && Boolean(item.href);
  const shapeLines = item.shape ?? {};
  const hasShape = spec.shape && (shapeLines.top || shapeLines.value || shapeLines.bottom);

  const badge = (
    <span className="max-w-full shrink-0 truncate rounded-full px-2 py-0.5 text-[10px] leading-[15px] font-bold" style={{ background: spec.badgeBg, color: spec.badgeFg }}>
      ● {item.badgeLabel}
    </span>
  );
  const eyebrow = item.eyebrow ? (
    <span className="min-w-0 truncate text-[9px] leading-[13.5px] font-bold tracking-[0.45px] uppercase" style={{ color: spec.eyebrow }}>
      {item.eyebrow}
    </span>
  ) : null;

  const cta = (
    <span className="block px-2.5 py-1 text-[10px] leading-[15px] font-semibold whitespace-nowrap" style={{ background: spec.ctaBg, color: spec.ctaFg }}>
      {item.ctaLabel}
      {spec.ctaArrow && " →"}
    </span>
  );

  return (
    <article className="relative flex overflow-hidden rounded-xl border" style={{ ...size, background: spec.background, borderColor: spec.border }}>
      <div className="flex min-w-0 flex-1 flex-col justify-between py-[13px] pl-[13px] pr-2.5">
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          {spec.shape ? (
            <div className="flex w-full min-w-0 items-center gap-1.5">
              {badge}
              {eyebrow}
            </div>
          ) : (
            <>
              {badge}
              {eyebrow && <span className="flex w-full pt-px">{eyebrow}</span>}
            </>
          )}
          <h3 className={`${item.target ? "line-clamp-1" : "line-clamp-2"} w-full pt-0.5 font-heading text-base leading-5 font-bold`} style={{ color: spec.title }}>
            {item.title}
            {item.highlight && (
              <>
                {" "}
                <span className="px-0.5" style={{ background: spec.highlightBg, color: spec.highlightFg }}>
                  {item.highlight}
                </span>
              </>
            )}
          </h3>
          {item.target && (
            <PromoTileTarget
              target={item.target}
              title={item.title}
              colors={{ title: spec.title, text: spec.text, price: spec.title, badgeBg: spec.highlightBg, badgeFg: spec.highlightFg }}
            />
          )}
          {item.description && (
            <p className={`${item.target ? "line-clamp-1" : "line-clamp-2"} w-full text-[11px] leading-[16.5px]`} style={{ color: spec.text }}>
              {item.description}
            </p>
          )}
        </div>
        {(item.showCta || item.tag) && (
          <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 pt-1.5">
            {item.showCta && (
              <span className="shrink-0" aria-hidden={linked || undefined}>
                {cta}
              </span>
            )}
            {item.tag && (
              <span
                className={`max-w-full truncate text-[10px] leading-[15px] font-semibold ${spec.tagBg === "transparent" ? "" : "px-2 py-1"}`}
                style={{ background: spec.tagBg, color: spec.tagFg }}
              >
                {item.tag}
              </span>
            )}
          </div>
        )}
      </div>

      {media && (
        <div className="relative w-[92px] shrink-0">
          <Image src={media.src} alt={media.alt} fill sizes="92px" quality={60} className="object-cover" onError={() => setImageFailed(true)} />
        </div>
      )}
      {spec.shape && hasShape && (
        <div className="flex shrink-0 items-center pr-2.5">
          <PromoShape kind={spec.shape} lines={shapeLines} />
        </div>
      )}
      <PromoTileLink item={item} preview={preview} clone={clone} />
    </article>
  );
}
