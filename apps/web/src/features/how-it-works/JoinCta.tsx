import { BannerCta } from "@/src/components/layout/BannerCta/BannerCta";
import { BannerSurface } from "@/src/components/layout/BannerSurface/BannerSurface";
import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import { IconTile } from "@/src/components/atoms/IconTile/IconTile";
import { routes } from "@/src/lib/routing/routes";

/** "Inscription en ligne" (the shop goes live once the team has checked its Kbis — not "instantanée"); "Sans engagement de durée" is the wording of the seller terms (article 3). */
const MENTIONS: { icon: IconName; label: string }[] = [
  { icon: "zap", label: "Inscription en ligne" },
  { icon: "check-circle", label: "Sans engagement de durée" },
  { icon: "heart", label: "Pensé par et pour la diaspora" },
];

export function JoinCta() {
  return (
    <BannerSurface tone="brown" className="px-6 py-10 sm:px-12 sm:py-14">
      {/* `BannerSurface` wraps its children in a plain block: the centred column lives in this inner flex container. */}
      <div className="flex flex-col items-center gap-5 text-center">
        <IconTile icon="store" tone="dark" size={56} className="bg-white/10 text-white" />
        <div>
          <h2 className="font-heading text-xl font-extrabold tracking-[-0.02em] sm:text-3xl">Prêt à retrouver les saveurs de la maison ?</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/80 sm:text-base">
            Cuisinez vos plats préférés sans compromis, tout en faisant vivre les commerçants de proximité.
          </p>
        </div>
        <div className="flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row">
          <ButtonLink variant="accent" href={`${routes.main.epiceries}?tri=distance`} icon={<Icon name="search" size={16} />}>
            Trouver une épicerie près de chez moi
          </ButtonLink>
          <BannerCta href={routes.main.merchantOnboarding} icon={<Icon name="store" size={16} />} className="h-11 justify-center">
            Vous êtes commerçant ? Rejoignez-nous
          </BannerCta>
        </div>
        <ul className="flex flex-col items-center gap-2 text-xs text-white/70 sm:flex-row sm:gap-5">
          {MENTIONS.map((mention) => (
            <li key={mention.label} className="flex items-center gap-1.5">
              <Icon name={mention.icon} size={14} decorative />
              {mention.label}
            </li>
          ))}
        </ul>
      </div>
    </BannerSurface>
  );
}
