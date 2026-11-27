import { BannerSurface } from "@/src/components/layout/BannerSurface/BannerSurface";

/** No photo of a real épicier/shopper exchange exists for this mock app, so the quote sits over `terroir-senegal-market.jpg` — the same sourced "pays d'origine" market photo used in the Carnet du Terroir, not a fabricated stock photo. */
export function MerchantTestimonialBanner() {
  return (
    <BannerSurface
      tone="brown"
      className="px-6 py-10 text-center sm:px-12"
      backgroundImage={{ src: "/terroir-senegal-market.jpg", alt: "" }}
    >
      <blockquote className="mx-auto max-w-2xl text-lg font-semibold italic text-white sm:text-xl">
        « Nous sommes le lien vivant entre le pays et la table de nos familles. »
      </blockquote>
    </BannerSurface>
  );
}
