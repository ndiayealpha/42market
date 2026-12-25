import type { ReactNode } from "react";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";

export interface ClickCollectCardProps {
  badgeIcon: IconName;
  badgeLabel: string;
  title: string;
  description: string;
  bullets: string[];
  footerLabel: string;
  tone?: "light" | "brown";
  /** Badge colour on the light card — the Figma alternates butter / olive. */
  badgeTone?: "butter" | "olive";
}

export function ClickCollectCard({ badgeIcon, badgeLabel, title, description, bullets, footerLabel, tone = "light", badgeTone = "butter" }: ClickCollectCardProps) {
  const isBrown = tone === "brown";

  const badgeClass = isBrown
    ? "bg-mk-olive text-mk-olive-ink"
    : badgeTone === "olive"
      ? "bg-mk-olive text-mk-olive-ink"
      : "bg-mk-butter text-mk-brown";

  const content: ReactNode = (
    <>
      <span className={`inline-flex w-fit items-center gap-1.5 px-3 py-1.5 text-xs font-bold ${badgeClass}`}>
        <Icon name={badgeIcon} size={14} decorative />
        {badgeLabel}
      </span>
      <h3 className={`font-heading text-xl leading-7 font-bold ${isBrown ? "text-white" : "text-mk-brown"}`}>{title}</h3>
      <p className={`text-sm leading-6 ${isBrown ? "text-white/80" : "text-mk-muted"}`}>{description}</p>
      <ul className="flex flex-col gap-2 text-xs">
        {bullets.map((bullet) => (
          <li key={bullet} className="flex items-start gap-2">
            <Icon name="check-circle" size={16} className={`mt-px shrink-0 ${isBrown ? "text-white" : "text-mk-forest"}`} decorative />
            <span className={isBrown ? "text-white/90" : "text-mk-brown"}>{bullet}</span>
          </li>
        ))}
      </ul>
      {/* Informative footer, never a link/button. */}
      <span
        className={`mt-auto flex w-full items-center justify-center px-3 py-3 text-center text-xs font-bold ${
          isBrown ? "border border-white/25 bg-white/10 text-white" : "bg-mk-blush text-mk-brown"
        }`}
      >
        {footerLabel}
      </span>
    </>
  );

  return (
    <div
      className={`flex h-full flex-col gap-4 p-6 text-left ${isBrown ? "bg-mk-cocoa text-white shadow-card" : "border border-mk-line/60 bg-surface"}`}
    >
      {content}
    </div>
  );
}
