import type { IconName } from "@/src/components/atoms/Icon/Icon";
import { Icon } from "@/src/components/atoms/Icon/Icon";

/** What the marketplace verifiably is: independent shops, free pickup (no service fee), pickup in the shop (home delivery is off — FEATURE_FLAGS.homeDelivery). */
const FEATURES: { icon: IconName; label: string }[] = [
  { icon: "tag", label: "Épiceries indépendantes" },
  { icon: "store", label: "Commerces de quartier" },
  { icon: "clock", label: "0 € de frais de retrait" },
  { icon: "check-circle", label: "Retrait en boutique" },
];

export function AboutHero() {
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <span className="inline-flex items-center gap-1.5 bg-mk-butter px-3 py-1.5 text-[13px] leading-4 font-bold text-mk-brown uppercase">
        <Icon name="sparkle" size={14} decorative />
        Notre histoire &amp; notre manifeste
      </span>
      <h1 className="max-w-2xl font-heading text-3xl leading-tight font-extrabold tracking-[-0.02em] text-mk-brown sm:text-[44px]">
        Le goût de chez nous,
        <br />
        près de chez vous.
      </h1>
      <p className="max-w-2xl text-sm text-mk-muted sm:text-base">
        L&apos;histoire de Sam &amp; Amadou, deux enfants de la diaspora qui ont transformé le manque des saveurs d&apos;enfance en un pont d&apos;accès
        direct vers les épiceries de quartier indépendantes.
      </p>
      <ul role="list" className="grid w-full max-w-4xl grid-cols-2 gap-3 border border-mk-line/60 bg-surface p-3 sm:grid-cols-4">
        {FEATURES.map((feature) => (
          <li key={feature.label} className="flex items-center gap-3 bg-mk-page px-3 py-4 text-left">
            <Icon name={feature.icon} size={20} className="shrink-0 text-mk-brown" decorative />
            <span className="text-xs font-semibold text-mk-brown sm:text-sm">{feature.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
