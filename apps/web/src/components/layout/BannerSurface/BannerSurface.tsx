import Image from "next/image";
import type { ReactNode } from "react";

export type BannerTone = "brown" | "forest";

const TONE_CLASSES: Record<BannerTone, string> = {
  brown: "bg-foreground text-white", // #39211F — confirmed against Main.png by pixel sampling
  forest: "bg-store-promo-forest text-white", // #1C331E — measured, no existing token close enough
};

/** Same tone color, dimmed, laid over `backgroundImage` so text stays legible — a literal class per tone (not built at runtime) so Tailwind can actually generate it. */
const OVERLAY_CLASSES: Record<BannerTone, string> = {
  brown: "bg-foreground/70",
  forest: "bg-store-promo-forest/70",
};

export interface BannerSurfaceProps {
  tone: BannerTone;
  children: ReactNode;
  className?: string;
  /** For anchor-scroll targets (e.g. a hero CTA scrolling to a section rendered as a banner). */
  id?: string;
  /** Optional real photo behind the content — dimmed under the tone's own color so text stays legible, never a fabricated stock photo. */
  backgroundImage?: { src: string; alt: string };
}

/** The dark background shared by the parcel banner (brown) and the promo banner (forest green). */
export function BannerSurface({ tone, children, className = "", id, backgroundImage }: BannerSurfaceProps) {
  return (
    <div id={id} className={`relative overflow-hidden rounded-2xl ${TONE_CLASSES[tone]} ${className}`}>
      {backgroundImage && (
        <>
          <Image src={backgroundImage.src} alt={backgroundImage.alt} fill sizes="100vw" quality={60} className="object-cover opacity-25" />
          <div className={`absolute inset-0 ${OVERLAY_CLASSES[tone]}`} aria-hidden />
        </>
      )}
      <div className="relative">{children}</div>
    </div>
  );
}
