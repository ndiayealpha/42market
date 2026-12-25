"use client";

import Image from "next/image";
import { useState } from "react";

import { PROMO_THEMES, type PromoThemeTokens } from "@/src/components/organisms/PromoCard/PromoCard.themes";
import type { HomePromoTileItem } from "@/src/domain/home-promos";

import { DesignedPromoTile } from "./DesignedPromoTile";
import { PromoTileLink, PromoTileTarget } from "./PromoTileParts";

/** Figma "Carrousel Promos" card: 332×166, flat background, text left, optional 80×96 photo right. */
export const HOME_PROMO_TILE_SIZE = { width: 332, height: 166 } as const;

const HEX = /^#([0-9a-f]{6})$/i;

/** Relative luminance of a #rrggbb color; null for anything else. */
function luminance(color: string): number | null {
  const match = HEX.exec(color);
  if (!match) return null;
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = parseInt(match[1].slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * The admin theme (plus its color overrides) → the tile's flat colors.
 * Figma uses one flat fill per card: the theme's deeper stop, unless the
 * team overrode a stop. The highlight is the Figma red on light cards and
 * the theme accent on dark ones (red on dark red would not read).
 */
function tileColors(item: HomePromoTileItem) {
  const tokens: PromoThemeTokens = { ...PROMO_THEMES[item.theme], ...item.colors };
  const background = item.colors.bgTo ?? item.colors.bgFrom ?? tokens.bgTo;
  const dark = (luminance(background) ?? 1) < 0.2;
  return {
    background,
    title: tokens.title,
    text: tokens.text,
    eyebrow: tokens.accent,
    highlight: dark ? tokens.accent : "var(--color-mk-red)",
    ctaBg: tokens.ctaBg,
    ctaFg: tokens.ctaFg,
    chip: dark ? "var(--color-mk-brown)" : tokens.title,
  };
}

export function HomePromoTile({ item, preview = false, clone = false }: { item: HomePromoTileItem; preview?: boolean; clone?: boolean }) {
  const colors = tileColors(item);
  // A broken photo falls back to the text-only layout rather than an empty frame.
  const [imageFailed, setImageFailed] = useState(false);
  if (item.design) return <DesignedPromoTile item={item} design={item.design} size={HOME_PROMO_TILE_SIZE} preview={preview} clone={clone} />;
  const media = imageFailed ? undefined : item.media;
  // The whole tile is one link (see PromoTileLink): the visible button is only its label.
  const linked = !preview && Boolean(item.href);
  const actions =
    item.showCta || item.tag ? (
      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 pt-2">
        {item.showCta && (
          <span className="shrink-0" aria-hidden={linked || undefined}>
            <span className="block px-2 py-1 text-[10px] leading-[15px] font-semibold whitespace-nowrap" style={{ background: colors.ctaBg, color: colors.ctaFg }}>
              {item.ctaLabel} →
            </span>
          </span>
        )}
        {item.tag && (
          <span
            className="max-w-full truncate border border-mk-line/60 bg-white px-[7px] py-[5px] text-[10px] leading-[15px] font-medium"
            style={{ color: colors.chip }}
          >
            {item.tag}
          </span>
        )}
      </div>
    ) : null;

  const text = (
    <div className="flex min-w-0 flex-col items-start gap-0.5 pt-1">
      <span className="max-w-full truncate bg-white px-1.5 py-0.5 text-[10px] leading-[15px] font-bold text-mk-brown">● {item.badgeLabel}</span>
      {item.eyebrow && (
        <p className="w-full truncate pt-px text-[9px] leading-[13.5px] font-bold tracking-[0.45px] uppercase" style={{ color: colors.eyebrow }}>
          {item.eyebrow}
        </p>
      )}
      <h3 className={`${item.target ? "line-clamp-1" : "line-clamp-2"} w-full font-heading text-base leading-5 font-bold`} style={{ color: colors.title }}>
        {item.title}
        {item.highlight && <span style={{ color: colors.highlight }}> {item.highlight}</span>}
      </h3>
      {item.target && (
        <PromoTileTarget target={item.target} title={item.title} colors={{ title: colors.title, text: colors.text, price: colors.highlight, badgeBg: "var(--color-mk-red)", badgeFg: "#fff" }} />
      )}
      {item.description && (
        <p className={`${item.target ? "line-clamp-1" : "line-clamp-2"} w-full text-[11px] leading-[16.5px]`} style={{ color: colors.text }}>
          {item.description}
        </p>
      )}
    </div>
  );

  return (
    <article
      className="relative flex overflow-hidden rounded-xl border border-mk-line/70 p-[15px]"
      style={{ ...HOME_PROMO_TILE_SIZE, background: colors.background }}
    >
      {media ? (
        <div className="flex w-full items-center gap-2.5">
          <div className="min-w-0 flex-1">
            {text}
            {actions}
          </div>
          <div className="relative h-24 w-20 shrink-0 overflow-hidden border border-mk-line/60">
            <Image src={media.src} alt={media.alt} fill sizes="80px" quality={60} className="object-cover" onError={() => setImageFailed(true)} />
          </div>
        </div>
      ) : (
        <div className="flex w-full flex-col justify-between">
          {text}
          {actions}
        </div>
      )}
      <PromoTileLink item={item} preview={preview} clone={clone} />
    </article>
  );
}
