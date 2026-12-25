import type { ReactNode } from "react";

/**
 * Building blocks of the Figma "LEFT PERSISTENT RAIL" asides (home, bons plans,
 * favoris, …): a 210px square column made of groups separated by a hairline,
 * each with an uppercase title and either link rows or checkboxes. Pure
 * presentation — every page keeps its own data, links and filters.
 */

export const RAIL_TITLE = "text-[10px] leading-[15px] font-bold tracking-[0.5px] text-mk-muted uppercase";

/** A link / button row of a rail without its vertical padding (a taller icon sets its own). */
export const RAIL_ROW_FRAME =
  "flex w-full items-center justify-between gap-2 px-2 text-left text-xs leading-4 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-mk-brown";

/** A link / button row of a rail (icon + label on the left, a count on the right): 28px high. */
export const RAIL_ROW = `${RAIL_ROW_FRAME} py-1.5`;

export const RAIL_ROW_ACTIVE = "bg-mk-butter font-semibold text-mk-brown";
export const RAIL_ROW_IDLE = "text-mk-ink hover:bg-mk-page";

/** The box of a checkbox row; its white tick is a sibling `peer-checked` glyph (see `RailCheck`). */
export const RAIL_CHECKBOX =
  "peer shrink-0 cursor-pointer appearance-none border border-mk-check bg-white checked:border-mk-cocoa checked:bg-mk-cocoa focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown";

/** The aside itself: square, 1px hairline, groups stacked. */
export function RailShell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <aside aria-label={label} className="flex flex-col border border-mk-line/70 bg-white p-px">
      {children}
    </aside>
  );
}

/**
 * A group of the rail. `nav` for link rows (the title is optional), `fieldset`
 * for checkboxes (the title is its legend). The last group has no bottom hairline.
 */
export function RailGroup({
  as = "nav",
  title,
  label,
  pt,
  contentClassName = "pt-2.5 gap-[4.5px]",
  children,
}: {
  as?: "nav" | "fieldset";
  title?: string;
  label?: string;
  /** Nav only: the top padding (default: 10px under a title, 8px without). */
  pt?: string;
  /** Fieldset only: classes of the list under the title (gap to the title, gaps between rows). */
  contentClassName?: string;
  children: ReactNode;
}) {
  const base = "border-b border-mk-line/50 last:border-b-0";
  if (as === "fieldset") {
    return (
      <fieldset className={`${base} px-2.5 pt-2.5 pb-[11px]`}>
        <legend className={`float-left w-full ${RAIL_TITLE}`}>{title}</legend>
        <div className={`clear-both flex flex-col ${contentClassName}`}>{children}</div>
      </fieldset>
    );
  }
  return (
    <nav aria-label={label ?? title} className={`${base} flex flex-col px-2 pb-[9px] ${title ? "gap-[6.5px]" : ""} ${pt ?? (title ? "pt-2.5" : "pt-2")}`}>
      {title && <p className={`px-2 ${RAIL_TITLE}`}>{title}</p>}
      {children}
    </nav>
  );
}

/** Base of the link rows of a `RailListGroup` (the padding above and below is the page's: the rows' pitch differs by rail). */
export const RAIL_LIST_LINK =
  "-mx-1.5 flex items-center justify-between gap-2 px-1.5 text-[11px] leading-[16.5px] text-mk-ink outline-none hover:bg-mk-page focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-mk-brown";

/** A titled list of plain links ("Épiceries participantes", "Épiceries en direct"): text flush with the title, a badge or count on the right. */
export function RailListGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <nav aria-label={title} className="flex flex-col gap-[3px] border-b border-mk-line/50 px-2.5 pt-2.5 pb-[7px] last:border-b-0">
      <p className={RAIL_TITLE}>{title}</p>
      <ul className="flex flex-col">{children}</ul>
    </nav>
  );
}

/**
 * A checkbox row of a rail: a 14px outlined box (or the 16px filled one of the
 * Figma "Épiceries" list with `size="lg"`), the label, an optional count.
 */
export function RailCheck({
  checked,
  onChange,
  children,
  count,
  size = "sm",
}: {
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
  count?: number;
  size?: "sm" | "lg";
}) {
  return (
    <label className={`flex w-full cursor-pointer items-center text-[11px] leading-[16.5px] text-mk-ink ${size === "lg" ? "gap-[5px]" : "gap-1.5"}`}>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" checked={checked} onChange={onChange} className={`${RAIL_CHECKBOX} ${size === "lg" ? "size-4" : "size-3.5"}`} />
        <svg aria-hidden viewBox="0 0 14 14" className="pointer-events-none absolute inset-0 m-auto hidden size-[78%] peer-checked:block">
          <path d="M3 7.2l2.6 2.6L11 4.4" fill="none" stroke="white" strokeWidth="1.8" />
        </svg>
      </span>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {count !== undefined && <span className="shrink-0 text-[10px] leading-[15px] text-mk-muted">{count}</span>}
    </label>
  );
}
