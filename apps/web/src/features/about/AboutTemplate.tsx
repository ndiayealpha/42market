import { Container } from "@/src/components/layout/Container/Container";
import { JoinCta } from "@/src/features/how-it-works/JoinCta";

import { AboutHero } from "./AboutHero";
import { ChallengesSection } from "./ChallengesSection";
import { CountriesSection } from "./CountriesSection";
import { ManifestoSection } from "./ManifestoSection";

/**
 * Same shape as `HowItWorksTemplate`: static copy, the only live bits (shop count, origins on the shelves, express time) live inside
 * `CountriesSection`. `mk-square`: the Figma is square-cornered. The "Avant 42 Markets" band runs edge to edge, as in the maquette.
 * `JoinCta` is reused as-is: the end-of-page CTAs ("Trouver une épicerie" / "Vous êtes commerçant ?") the Comment ça marche page renders.
 */
export function AboutTemplate() {
  return (
    <div className="mk-square">
      <Container className="flex flex-col gap-14 py-10 sm:py-14">
        <AboutHero />
        <ManifestoSection />
      </Container>
      <div className="bg-mk-page py-12 sm:py-16">
        <Container>
          <ChallengesSection />
        </Container>
      </div>
      <Container className="flex flex-col gap-14 py-12 sm:py-16">
        <CountriesSection />
        <JoinCta />
      </Container>
    </div>
  );
}
