import type { SVGAttributes } from "react";

/**
 * The three glyphs the Figma merchant shell uses that the design-system
 * `Icon` registry doesn't have yet (dashboard grid, receipt, burger menu).
 * Same 24×24 / 1.8 stroke style and props as `Icon` — candidates to move
 * into `components/atoms/Icon` once that registry is opened up for edits.
 */
export type MerchantShellIconName = "dashboard" | "receipt" | "menu";

const PATHS: Record<MerchantShellIconName, React.ReactNode> = {
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="9" rx="1" stroke="currentColor" strokeWidth="1.8" fill="none" />
      <rect x="13.5" y="3.5" width="7" height="5" rx="1" stroke="currentColor" strokeWidth="1.8" fill="none" />
      <rect x="3.5" y="15.5" width="7" height="5" rx="1" stroke="currentColor" strokeWidth="1.8" fill="none" />
      <rect x="13.5" y="11.5" width="7" height="9" rx="1" stroke="currentColor" strokeWidth="1.8" fill="none" />
    </>
  ),
  receipt: (
    <>
      <path
        d="M7 20.5V3.5h12V18a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18v-2h10.5v2a2.5 2.5 0 0 0 2.5 2.5"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="none"
        strokeLinejoin="round"
      />
      <path d="M10 7.5h6M10 11h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  menu: <path d="M4 6.5h16M4 12h16M4 17.5h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />,
};

export interface MerchantShellIconProps extends Omit<SVGAttributes<SVGSVGElement>, "name"> {
  name: MerchantShellIconName;
  size?: number;
}

export function MerchantShellIcon({ name, size = 20, ...props }: MerchantShellIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...props}>
      {PATHS[name]}
    </svg>
  );
}
