import { Icon } from "@/src/components/atoms/Icon/Icon";
import { TextLink } from "@/src/components/atoms/Link/Link";
import { routes } from "@/src/lib/routing/routes";

export interface ZeroSpamCardProps {
  averagePerDay: number;
}

/** "1 alerte / jour" / "2 alertes / jour" — fr-FR treats 0 as plural, same convention as the rest of the app. */
function formatFrequencyLabel(averagePerDay: number): string {
  const value = averagePerDay.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return averagePerDay === 1 ? `${value} alerte / jour` : `${value} alertes / jour`;
}

/**
 * N7 — square, ruled card. Only claims the product actually backs: what the
 * feed contains (orders, neighbourhood stores, chosen alerts), no third-party ads, and
 * the channel switches above. The mockup's compliance wording isn't repeated here —
 * "En savoir plus" leads to the real privacy policy instead. The frequency is
 * the user's own measured average, not a marketing figure.
 */
export function ZeroSpamCard({ averagePerDay }: ZeroSpamCardProps) {
  return (
    <section aria-labelledby="zero-spam-title" className="flex flex-col gap-3 border border-mk-line bg-white p-4">
      <h2 id="zero-spam-title" className="flex items-center gap-2.5 font-heading text-lg font-bold text-mk-brown">
        <Icon name="shield" size={17} className="text-mk-forest" />
        Engagement Zéro Spam
      </h2>
      <p className="text-sm leading-relaxed text-mk-cocoa">
        Vos notifications parlent de vos commandes, de vos épiceries de quartier et des alertes que vous avez choisies. Aucune publicité de tiers, et
        vos canaux se règlent juste au-dessus.
      </p>
      <div className="flex items-center justify-between gap-2 border-t border-mk-line pt-3 text-xs">
        <span className="text-mk-muted">
          Fréquence moyenne : <span className="font-bold text-mk-brown">{formatFrequencyLabel(averagePerDay)}</span>
        </span>
        <TextLink href={routes.main.privacyPolicy} variant="default" className="font-bold">
          En savoir plus
        </TextLink>
      </div>
    </section>
  );
}
