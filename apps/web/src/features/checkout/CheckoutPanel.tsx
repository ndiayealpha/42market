import type { ReactNode } from "react";

export interface CheckoutPanelProps {
  /** Lands on the `<section>` (the stepper's `#id` anchors) and derives the `{id}-heading` the stepper focuses. */
  id: string;
  number: number;
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Figma "Parcours retrait 1" section box: bordered white panel, square
 * step number, Bricolage title. Same `<section aria-labelledby>` + focusable
 * `<h2 id>` contract as the shared `Section`, which `CheckoutStepper` relies on.
 */
export function CheckoutPanel({ id, number, title, action, children, className = "" }: CheckoutPanelProps) {
  const headingId = `${id}-heading`;

  return (
    <section id={id} aria-labelledby={headingId} className={`scroll-mt-28 border border-mk-line bg-white p-4 sm:p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:mb-5">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden className="flex size-[26px] shrink-0 items-center justify-center border border-mk-line bg-mk-page text-xs font-bold text-mk-brown">
            {number}
          </span>
          <h2 id={headingId} tabIndex={-1} className="font-heading text-xl leading-tight font-bold text-mk-brown focus:outline-none sm:text-2xl">
            {title}
          </h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
