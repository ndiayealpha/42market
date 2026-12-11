import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

export interface GazetteCtaProps {
  /** "light" on the white footer cards, "dark" on a brown banner. */
  tone?: "light" | "dark";
}

/**
 * The only real newsletter sign-up is the signed-in customer's
 * "newsletter des terroirs" preference (profile › Modifier mes
 * informations), so this points there — anonymous visitors go through
 * login first. No address is collected here, and no fake "inscrit !"
 * message: nothing is sent yet, and the copy says so.
 */
export function GazetteCta({ tone = "light" }: GazetteCtaProps) {
  const muted = tone === "dark" ? "text-white/80" : "text-muted-foreground";
  return (
    <div className="flex flex-col gap-3">
      <p className={`text-sm ${muted}`}>
        Recettes, portraits d&apos;artisans et nouveaux arrivages. Activez la Gazette dans votre profil : vous la recevrez dès son lancement.
      </p>
      <ButtonLink href={routes.main.profileEdit} variant="primary-md" icon={<Icon name="mail" size={16} decorative />} className="w-fit">
        Activer la Gazette
      </ButtonLink>
    </div>
  );
}
