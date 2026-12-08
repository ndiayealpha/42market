import type { SVGAttributes } from "react";

/**
 * Glyphs the Figma Stocks screens use that the design-system `Icon`
 * registry doesn't have (warning triangle, "no entry", percent, hourglass,
 * barcode, layers, ⋮ …). Same 24×24 / 1.8 stroke style and props as
 * `Icon` and `MerchantShellIcon` — candidates to move into
 * `components/atoms/Icon` once that registry is opened up for edits.
 */
export type MerchantStockIconName =
  | "clipboard-check"
  | "alert-triangle"
  | "ban"
  | "percent"
  | "hourglass"
  | "barcode"
  | "layers"
  | "more-vertical"
  | "pencil"
  | "send"
  | "camera"
  | "plus-square"
  | "grid"
  | "file-csv"
  | "check"
  | "bag"
  | "car"
  | "globe"
  | "flame"
  | "badge"
  | "wand"
  | "plus-minus"
  | "edit-square";

const stroke = { stroke: "currentColor", strokeWidth: 1.8, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

const PATHS: Record<MerchantStockIconName, React.ReactNode> = {
  "clipboard-check": (
    <>
      <rect x="5" y="4.5" width="14" height="16" rx="1.5" {...stroke} />
      <path d="M9 4.5V3h6v1.5M9 12.5l2 2 4-4" {...stroke} />
    </>
  ),
  "alert-triangle": (
    <>
      <path d="M12 3.5 2.5 20h19L12 3.5Z" {...stroke} />
      <path d="M12 10v4.5M12 17.2v.3" {...stroke} />
    </>
  ),
  ban: (
    <>
      <circle cx="12" cy="12" r="8.5" {...stroke} />
      <path d="m6 6 12 12" {...stroke} />
    </>
  ),
  percent: (
    <>
      <path d="M18.5 5.5 5.5 18.5" {...stroke} />
      <circle cx="7" cy="7" r="2" {...stroke} />
      <circle cx="17" cy="17" r="2" {...stroke} />
    </>
  ),
  hourglass: <path d="M6.5 3.5h11M6.5 20.5h11M7.5 3.5c0 5 9 5 9 8.5s-9 3.5-9 8.5M16.5 3.5c0 5-9 5-9 8.5s9 3.5 9 8.5" {...stroke} />,
  barcode: <path d="M4 5v14M7 5v14M10.5 5v14M13 5v14M16.5 5v14M20 5v14" {...stroke} strokeLinecap="butt" />,
  layers: (
    <>
      <path d="m12 3.5 9 4.5-9 4.5-9-4.5 9-4.5Z" {...stroke} />
      <path d="m3 12 9 4.5 9-4.5M3 16l9 4.5 9-4.5" {...stroke} />
    </>
  ),
  "more-vertical": (
    <>
      <circle cx="12" cy="5.5" r="1.6" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <circle cx="12" cy="18.5" r="1.6" fill="currentColor" />
    </>
  ),
  pencil: <path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" {...stroke} />,
  send: <path d="M21 3 3 10.5l7 3 3 7L21 3ZM10 13.5 21 3" {...stroke} />,
  camera: (
    <>
      <path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2.5L9 5h6l1.5 2H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5v-9Z" {...stroke} />
      <circle cx="12" cy="12.5" r="3.2" {...stroke} />
    </>
  ),
  "plus-square": (
    <>
      <rect x="4" y="4" width="16" height="16" rx="1.5" {...stroke} />
      <path d="M12 8.5v7M8.5 12h7" {...stroke} />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="6" height="6" rx="1" {...stroke} />
      <rect x="14" y="4" width="6" height="6" rx="1" {...stroke} />
      <rect x="4" y="14" width="6" height="6" rx="1" {...stroke} />
      <rect x="14" y="14" width="6" height="6" rx="1" {...stroke} />
    </>
  ),
  "file-csv": (
    <>
      <path d="M6 3.5h8.5l4 4v13H6v-17Z" {...stroke} />
      <path d="M14 3.5V8h4.5" {...stroke} />
      <text x="12.2" y="17.5" textAnchor="middle" fontSize="5.4" fontWeight="700" fill="currentColor" fontFamily="sans-serif">
        CSV
      </text>
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" {...stroke} />,
  bag: (
    <>
      <path d="M5 8h14l-1 12.5H6L5 8Z" {...stroke} />
      <path d="M9 10V6.5a3 3 0 0 1 6 0V10" {...stroke} />
    </>
  ),
  car: (
    <>
      <path d="M4 16.5v-4l2-5h12l2 5v4H4ZM4 12.5h16" {...stroke} />
      <circle cx="7.5" cy="16.5" r="1.6" {...stroke} />
      <circle cx="16.5" cy="16.5" r="1.6" {...stroke} />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" {...stroke} />
      <path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5Z" {...stroke} />
    </>
  ),
  flame: <path d="M12 21c-3.6 0-6-2.4-6-5.7 0-3.5 3-5.3 3.5-9.3 2.4 1.4 3.7 3.4 3.9 5.6.7-.5 1.2-1.4 1.4-2.6 1.9 1.6 3.2 3.8 3.2 6.3C18 18.6 15.6 21 12 21Z" {...stroke} />,
  badge: (
    <>
      <circle cx="12" cy="9" r="5" {...stroke} />
      <path d="m8.8 13 -1.8 7.5 5-2.5 5 2.5-1.8-7.5" {...stroke} />
    </>
  ),
  wand: <path d="m4 20 11-11M13.5 7.5l3 3M17 3v3M15.5 4.5h3M20 9v2M19 10h2M9 3.5v2M8 4.5h2" {...stroke} />,
  "plus-minus": <path d="M12 4v8M8 8h8M7 18h10" {...stroke} />,
  "edit-square": (
    <>
      <path d="M11 4.5H5.5A1.5 1.5 0 0 0 4 6v12.5A1.5 1.5 0 0 0 5.5 20H18a1.5 1.5 0 0 0 1.5-1.5V13" {...stroke} />
      <path d="M9 15v-3l9-9 3 3-9 9H9Z" {...stroke} />
    </>
  ),
};

export interface MerchantStockIconProps extends Omit<SVGAttributes<SVGSVGElement>, "name"> {
  name: MerchantStockIconName;
  size?: number;
}

export function MerchantStockIcon({ name, size = 16, ...props }: MerchantStockIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...props}>
      {PATHS[name]}
    </svg>
  );
}
