"use client";

import { Eyebrow } from "@/src/components/layout/Eyebrow/Eyebrow";

import { ClickCollectCard } from "./ClickCollectCard";
import { expressLabel } from "@/src/domain/pickup-promise";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

export function ClickCollectSection() {
  const rules = usePlatformRules();
  return (
    <div className="flex flex-col items-center gap-8 text-center">
      <div className="max-w-2xl">
        <Eyebrow className="justify-center">Click &amp; Collect en épicerie</Eyebrow>
      </div>

      <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
        <ClickCollectCard
          badgeLabel={expressLabel(rules)}
          title="Préparé par votre épicier"
          description="Vous commandez en ligne, l'épicerie prépare votre panier et vous prévient dès qu'il est prêt."
          bullets={["0 € de frais de retrait au comptoir", "Créneau de retrait choisi à la commande"]}
          footerLabel="Retrait aux heures d'ouverture de l'épicerie"
        />
        <ClickCollectCard
          badgeLabel="Au comptoir"
          title="Vérifiez vos courses sur place"
          description="Au retrait, vous présentez votre QR code ou votre code PIN et vous voyez vos produits avant de repartir."
          bullets={["Articles manquants non facturés", "Annulation possible tant que la préparation n'a pas commencé"]}
          footerLabel="Remise en main propre par le commerçant"
        />
        <ClickCollectCard
          tone="brown"
          badgeLabel="Pas encore disponible"
          title="Livraison à domicile"
          description="42 Markets fonctionne aujourd'hui uniquement en retrait en épicerie. La livraison à domicile n'est pas proposée."
          bullets={["Retrait en boutique uniquement", "Aucune date de lancement annoncée"]}
          footerLabel="Click & Collect uniquement"
        />
      </div>
    </div>
  );
}
