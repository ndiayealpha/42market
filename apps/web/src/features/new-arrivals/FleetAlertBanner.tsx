import { Chip } from "@/src/components/atoms/Chip/Chip";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { BannerCta } from "@/src/components/layout/BannerCta/BannerCta";
import { BannerSurface } from "@/src/components/layout/BannerSurface/BannerSurface";
import { routes } from "@/src/lib/routing/routes";

/**
 * Mirrors `LoyaltyBanner`'s "inline" `BannerSurface` layout. The real
 * channel for arrivals is the in-app feed (favorite shops' flash sales):
 * no SMS and no flight schedule exist, so none is promised.
 */
export function FleetAlertBanner() {
  return (
    <BannerSurface tone="brown" className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <Chip tone="cream" size="sm" shape="pill" icon={<Icon name="truck" size={12} decorative />} uppercase className="self-start">
          Alerte Fret &amp; Débarquements Directs
        </Chip>
        <h2 className="mt-3 font-heading text-2xl font-extrabold text-white sm:text-[32px]">
          Ne ratez plus jamais un arrivage rare de mangues, safous ou tubercules frais
        </h2>
        <p className="mt-1 max-w-xl text-sm text-white/80">
          Les cargaisons de fruits exotiques par avion et les poissons fumés s&apos;écoulent souvent en moins de 3 heures. Ajoutez votre
          épicerie en favori pour suivre ses arrivages et ses ventes flash dans vos notifications.
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
        <BannerCta href={routes.main.notifications} icon={<Icon name="bell" size={14} decorative />}>
          Voir mes notifications
        </BannerCta>
      </div>
    </BannerSurface>
  );
}
