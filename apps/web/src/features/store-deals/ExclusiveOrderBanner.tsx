import { Chip } from "@/src/components/atoms/Chip/Chip";
import { MetaChip } from "@/src/components/atoms/MetaChip/MetaChip";
import { InfoBanner } from "@/src/components/organisms/InfoBanner/InfoBanner";
import { EXPRESS_PICKUP_CONFIG } from "@/src/domain/store-deals";
import { usePickupTime } from "@/src/hooks/usePickupTime";

/** D1 — explains the mono-store cart rule up front, before any product is added. */
export function ExclusiveOrderBanner() {
  const pickupTime = usePickupTime();
  return (
    <InfoBanner
      icon="store"
      title={
        <>
          Commande exclusive par boutique
          <Chip tone="dark" size="sm" shape="pill" uppercase>
            Click &amp; Collect 42
          </Chip>
        </>
      }
      description="Chaque panier est rattaché à une seule épicerie partenaire pour un retrait sans frais, payé sur place : en express aux heures d'ouverture, ou sur le créneau de votre choix."
      trailing={
        <>
          <MetaChip icon="clock" label={pickupTime} />
          <MetaChip icon="check-circle" label={EXPRESS_PICKUP_CONFIG.freeFeeLabel} />
        </>
      }
    />
  );
}
