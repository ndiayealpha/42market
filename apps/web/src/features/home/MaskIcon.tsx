import type { CSSProperties } from "react";

/**
 * A Figma SVG (public/figma/home) used as a mask, so it takes the current
 * text color: one file per glyph whatever the tint of the pill it sits in.
 */
export function MaskIcon({ src, size, className = "" }: { src: string; size: number; className?: string }) {
  const style: CSSProperties = {
    width: size,
    height: size,
    maskImage: `url(${src})`,
    WebkitMaskImage: `url(${src})`,
    maskSize: "contain",
    WebkitMaskSize: "contain",
    maskRepeat: "no-repeat",
    WebkitMaskRepeat: "no-repeat",
    maskPosition: "center",
    WebkitMaskPosition: "center",
  };
  return <span aria-hidden className={`inline-block shrink-0 bg-current ${className}`} style={style} />;
}
