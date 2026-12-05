"use client";

import { BannerCta } from "@/src/components/layout/BannerCta/BannerCta";
import { BannerSurface } from "@/src/components/layout/BannerSurface/BannerSurface";
import { Chip } from "@/src/components/atoms/Chip/Chip";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useMyShops } from "@/src/features/merchant-space/useMyShops";
import { routes } from "@/src/lib/routing/routes";

/** Reuses `routes.main.merchantOnboarding` — the same destination as the Header's `StoreRegistrationButton`. A user who already runs a shop gets the way into their merchant space instead. */
export function JoinNetworkBanner() {
  const { shops } = useMyShops();
  if (shops.length > 0) {
    return (
      <BannerSurface tone="brown" className="flex flex-col gap-4 p-5">
        <Chip tone="cream" size="sm" shape="pill" icon={<Icon name="store" size={12} decorative />} uppercase className="self-start">
          Espace épicier
        </Chip>
        <div>
          <h2 className="font-heading text-lg font-bold text-white">
            {shops.length === 1 ? shops[0].name : `${shops.length} épiceries`}
          </h2>
          <p className="mt-1 text-sm text-white/80">Commandes, stocks et vitrine de votre boutique — avec ce même compte, sans vous reconnecter.</p>
        </div>
        <BannerCta href={routes.commercant.root} className="self-start">
          Accéder à mon espace épicier
        </BannerCta>
      </BannerSurface>
    );
  }

  return (
    <BannerSurface tone="brown" className="flex flex-col gap-4 p-5">
      <Chip tone="cream" size="sm" shape="pill" icon={<Icon name="store" size={12} decorative />} uppercase className="self-start">
        Rejoindre le réseau de proximité
      </Chip>
      <div>
        <h2 className="font-heading text-lg font-bold text-white">Vous êtes commerçant, primeur ou traiteur ligérien ?</h2>
        <p className="mt-1 text-sm text-white/80">
          Inscrivez votre épicerie sur 42 Markets et valorisez vos produits du terroir auprès des habitants de votre quartier.
        </p>
      </div>
      <BannerCta href={routes.main.merchantOnboarding} className="self-start">
        Inscrire mon commerce sur 42 Markets
      </BannerCta>
    </BannerSurface>
  );
}
