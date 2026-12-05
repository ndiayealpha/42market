import { BannerSurface } from "@/src/components/layout/BannerSurface/BannerSurface";
import { GazetteCta } from "@/src/components/molecules/GazetteCta/GazetteCta";

/** The Carnet's newsletter banner — the sign-up is the real profile preference (see `GazetteCta`), never a fake "inscription confirmée". */
export function NewsletterCta() {
  return (
    <BannerSurface tone="brown" className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-heading text-lg font-extrabold sm:text-xl">La Gazette des terroirs dans votre boîte mail</h2>
        <p className="mt-1 max-w-md text-sm text-white/80">
          Une recette rare, un portrait d&apos;artisan passionné et les arrivages d&apos;épices fraîches chez les épiceries de votre quartier.
        </p>
      </div>
      <div className="w-full sm:max-w-sm">
        <GazetteCta tone="dark" />
      </div>
    </BannerSurface>
  );
}
