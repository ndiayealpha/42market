import { Container } from "@/src/components/layout/Container/Container";

import { HowItWorksHero } from "./HowItWorksHero";
import { HowItWorksSteps } from "./HowItWorksSteps";
import { JoinCta } from "./JoinCta";
import { RecipeBasketTeaser } from "./RecipeBasketTeaser";
import { ValuesSection } from "./ValuesSection";

/** Pure, static page (the express time is read from the platform rules inside `HowItWorksSteps`). `mk-square`: the Figma is square-cornered. */
export function HowItWorksTemplate() {
  return (
    <div className="mk-square">
      <Container className="flex flex-col gap-12 py-10 sm:gap-14 sm:py-14">
        <HowItWorksHero />
        <HowItWorksSteps />
        <RecipeBasketTeaser />
        <JoinCta />
        <ValuesSection />
      </Container>
    </div>
  );
}
