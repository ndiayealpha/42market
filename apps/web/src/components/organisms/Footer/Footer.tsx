import { FooterDesktop } from "./FooterDesktop";
import { FooterMobile } from "./FooterMobile";

export interface FooterProps {
  year?: number;
}

/**
 * Site-wide footer. Above `md`, the compact Figma footer (`FooterDesktop`);
 * below it, `FooterMobile`, built from the same constants — only the layout
 * differs.
 */
export function Footer({ year = new Date().getFullYear() }: FooterProps) {
  return (
    <footer>
      <div className="hidden md:block">
        <FooterDesktop year={year} />
      </div>
      <div className="md:hidden">
        <FooterMobile year={year} />
      </div>
    </footer>
  );
}
