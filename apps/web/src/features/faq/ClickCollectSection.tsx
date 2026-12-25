"use client";

import { usePickupTime } from "@/src/hooks/usePickupTime";

import { ClickCollectCard } from "./ClickCollectCard";

export function ClickCollectSection() {
  // The one pickup delay shown app-wide, from the platform rules — never a hand-typed "15 à 30 min".
  const pickupTime = usePickupTime();
  return (
    <section aria-labelledby="click-collect-title" className="flex flex-col items-center gap-8 text-center">
      <div className="flex max-w-2xl flex-col gap-3">
        <h2 id="click-collect-title" className="font-heading text-3xl leading-tight font-extrabold tracking-[-0.02em] text-mk-brown sm:text-[40px]">
          100% Click &amp; Collect en Épicerie
        </h2>
        <p className="text-sm text-mk-muted sm:text-base">Vos commandes sont préparées par les épiciers de votre quartier, puis remises en main propre au comptoir.</p>
      </div>

      <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-3">
        <ClickCollectCard
          badgeIcon="timer"
          badgeLabel={`Prêt en ${pickupTime}`}
          title="Préparé par votre épicier"
          description="Vous commandez en ligne, l'épicerie prépare votre panier et vous prévient dès qu'il est prêt."
          bullets={["0 € de frais de retrait au comptoir", "Créneau de retrait choisi à la commande"]}
          footerLabel="Retrait aux heures d'ouverture de l'épicerie"
        />
        <ClickCollectCard
          badgeIcon="store"
          badgeLabel="Au comptoir"
          badgeTone="olive"
          title="Vérifiez vos courses sur place"
          description="Au retrait, vous présentez votre QR code ou votre code PIN et vous voyez vos produits avant de repartir."
          bullets={["Articles manquants non facturés", "Annulation possible tant que l'épicerie n'a pas accepté la commande"]}
          footerLabel="Remise en main propre par le commerçant"
        />
        <ClickCollectCard
          tone="brown"
          badgeIcon="truck"
          badgeLabel="Pas encore disponible"
          title="Livraison à domicile"
          description="42 Markets fonctionne aujourd'hui uniquement en retrait en épicerie. La livraison à domicile n'est pas proposée."
          bullets={["Retrait en boutique uniquement", "Aucune date de lancement annoncée"]}
          footerLabel="Click & Collect uniquement"
        />
      </div>
    </section>
  );
}
