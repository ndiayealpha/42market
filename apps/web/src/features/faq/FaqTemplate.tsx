import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Container } from "@/src/components/layout/Container/Container";
import type { FaqItem } from "@/src/domain/faq";
import { routes } from "@/src/lib/routing/routes";

import { ClickCollectSection } from "./ClickCollectSection";
import { FaqAccordion } from "./FaqAccordion";
import { FaqHero } from "./FaqHero";

export interface FaqTemplateProps {
  items: FaqItem[];
}

/** `mk-square`: the Figma is square-cornered (same wrapper as the other redesigned pages). */
export function FaqTemplate({ items }: FaqTemplateProps) {
  return (
    <div className="mk-square">
      <Container className="flex flex-col gap-14 py-10 sm:py-14">
        <FaqHero />
        <div className="mx-auto w-full max-w-[1008px]">
          <FaqAccordion items={items} />
        </div>
        <ClickCollectSection />

        <div className="flex flex-col items-center gap-3 bg-mk-page px-6 py-8 text-center">
          <p className="font-heading text-lg font-bold text-mk-brown">Une autre question ?</p>
          <p className="max-w-md text-sm text-mk-muted">Écrivez-nous via le formulaire de contact : notre équipe vous répond par e-mail.</p>
          <ButtonLink href={routes.main.contact} variant="primary-md">
            Nous contacter
          </ButtonLink>
        </div>
      </Container>
    </div>
  );
}
