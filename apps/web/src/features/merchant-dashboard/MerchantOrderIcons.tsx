import type { SVGAttributes } from "react";

/**
 * Glyphs the Figma order screens use that the design-system `Icon`
 * registry doesn't have (kebab, check, warning, camera, hand-over…). Same
 * 24×24 / 1.8 stroke style and props as `Icon` and `MerchantShellIcon` —
 * candidates to move into `components/atoms/Icon` once that registry is
 * opened up for edits.
 */
export type MerchantOrderIconName =
  | "kebab"
  | "check"
  | "warning"
  | "camera"
  | "handover"
  | "keyboard"
  | "send"
  | "cloud-upload"
  | "folder"
  | "filter"
  | "check-double"
  | "user-check"
  | "info"
  | "receipt"
  | "grid";

const STROKE = { stroke: "currentColor", strokeWidth: 1.8, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

const PATHS: Record<MerchantOrderIconName, React.ReactNode> = {
  kebab: (
    <>
      <circle cx="12" cy="5" r="1.6" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <circle cx="12" cy="19" r="1.6" fill="currentColor" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" {...STROKE} strokeWidth={2.2} />,
  warning: (
    <>
      <path d="M12 3.5L2.5 20h19L12 3.5z" fill="currentColor" />
      <path d="M12 10v4.5" stroke="white" strokeWidth={2} strokeLinecap="round" />
      <circle cx="12" cy="17.2" r="1.1" fill="white" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" fill="currentColor" />
      <circle cx="12" cy="13" r="3.2" fill="white" />
    </>
  ),
  handover: (
    <>
      <path d="M3 14h3l3.5 3.5c.8.8 2 .8 2.8 0L18 12" {...STROKE} />
      <path d="M21 14h-2.5M6 14V10l4-3 3 2 2.5-1.5L21 10v4" {...STROKE} />
    </>
  ),
  keyboard: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="1.5" {...STROKE} />
      <path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7.5 14h9" {...STROKE} strokeWidth={2} />
    </>
  ),
  send: <path d="M21 3L10 14M21 3l-6.5 18-3.5-7-7-3.5L21 3z" {...STROKE} />,
  "cloud-upload": (
    <>
      <path d="M7 18a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18 8.5a4 4 0 0 1 0 9.5" fill="currentColor" />
      <path d="M12 20v-7M9 15.5l3-3 3 3" stroke="white" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  folder: <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.2l2 2.2h8.8A1.5 1.5 0 0 1 21 8.7V18a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V6.5z" fill="currentColor" />,
  filter: <path d="M3.5 5h17l-6.5 8v5.5l-4 1.5v-7L3.5 5z" fill="currentColor" />,
  "check-double": <path d="M2.5 12.5l4 4 8-9M10.5 15.5l1 1 8-9" {...STROKE} />,
  "user-check": (
    <>
      <circle cx="9" cy="8" r="3.5" {...STROKE} />
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 11.5l2 2 3.5-4" {...STROKE} />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9.5" fill="currentColor" />
      <path d="M12 11v6" stroke="white" strokeWidth={2} strokeLinecap="round" />
      <circle cx="12" cy="7.8" r="1.2" fill="white" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 2.5h12v19l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5v-19z" fill="currentColor" />
      <path d="M9 7.5h6M9 11h6M9 14.5h4" stroke="white" strokeWidth={1.6} strokeLinecap="round" />
    </>
  ),
  grid: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1" {...STROKE} />
      <path d="M3.5 12h17M12 4.5v15" {...STROKE} />
    </>
  ),
};

export interface MerchantOrderIconProps extends Omit<SVGAttributes<SVGSVGElement>, "name"> {
  name: MerchantOrderIconName;
  size?: number;
}

export function MerchantOrderIcon({ name, size = 20, ...props }: MerchantOrderIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...props}>
      {PATHS[name]}
    </svg>
  );
}
