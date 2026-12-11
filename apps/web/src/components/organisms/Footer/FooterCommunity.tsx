import { GazetteCta } from "@/src/components/molecules/GazetteCta/GazetteCta";

/**
 * The footer's community row: the Gazette des terroirs sign-up (a real
 * profile preference). No social icons until the brand's real account URLs
 * exist — see `SocialLinks`, which takes them as a prop.
 */
export function FooterCommunity() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 pb-10 sm:px-6">
      <h3 className="text-sm font-semibold text-foreground">La Gazette des terroirs</h3>
      <div className="md:max-w-xl">
        <GazetteCta />
      </div>
    </div>
  );
}
