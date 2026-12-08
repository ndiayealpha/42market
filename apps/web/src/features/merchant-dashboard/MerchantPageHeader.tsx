"use client";

import Link from "next/link";
import { useLayoutEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import { useMerchantShell } from "@/src/features/merchant-space/merchant-shell-context";
import { routes } from "@/src/lib/routing/routes";

import { MerchantPendingOrdersBadge } from "./MerchantPendingOrdersBadge";

export type MerchantHeaderPillTone = "success" | "danger" | "neutral" | "highlight";

export interface MerchantHeaderPillProps {
  label: string;
  /**
   * success = pale green / green text ("Ouvert jusqu'à 20h00"), danger = brick red ("Fermé jusqu'à 08h"),
   * neutral = brown-grey, highlight = cream with a thin border, dark text, green icon ("Code 482 910 validé").
   * Defaults to success.
   */
  tone?: MerchantHeaderPillTone;
  /** Replaces the leading dot (e.g. `"check-circle"` on the validated-code pill). */
  icon?: IconName;
}

const PILL_TONES: Record<MerchantHeaderPillTone, { pill: string; mark: string }> = {
  success: { pill: "h-6 bg-catalog-success/15 text-catalog-success", mark: "" },
  danger: { pill: "h-6 bg-catalog-danger/10 text-catalog-danger", mark: "" },
  neutral: { pill: "h-6 bg-catalog-chip text-ink-muted", mark: "" },
  highlight: { pill: "h-[26px] border border-catalog-badge-gold/25 bg-catalog-badge-cream text-foreground-strong", mark: "text-catalog-success" },
};

/** The status pill of the Figma header ("Ouvert jusqu'à 20h00", "Code 482 910 validé") — exported for reuse in page content. */
export function MerchantHeaderPill({ label, tone = "success", icon }: MerchantHeaderPillProps) {
  const style = PILL_TONES[tone];
  return (
    <span className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 text-xs font-semibold ${style.pill}`}>
      {icon ? (
        <Icon name={icon} size={14} decorative className={style.mark} />
      ) : (
        <span className={`h-2 w-2 rounded-full bg-current ${style.mark}`} aria-hidden />
      )}
      {label}
    </span>
  );
}

export interface MerchantPageHeaderProps {
  title: string;
  /** Square "<" button before the title. Defaults to the stocks list — every screen in this journey is reached from there except the section roots. Pass `null` on a root screen (dashboard/commandes/stocks/profil/...) to hide it. */
  backHref?: string | null;
  /** Back button as an action instead of a link (wizard steps, closing an in-page mode). Wins over `backHref`. */
  onBack?: () => void;
  /** Accessible name of the back button. Defaults to "Retour". */
  backLabel?: string;
  /** Status pill after the title — real data only (opening status, validation result, ...). */
  pill?: MerchantHeaderPillProps | null;
  /** Visually hides the title (kept as the page's `<h1>` for screen readers) — for headers whose visible content is `children` only, like Figma's Stocks/Commandes search bar. */
  hideTitle?: boolean;
  /** Extra header content after the title/pill, e.g. a search field + filter button. Grows to fill the row; keep it compact (64px header). */
  children?: ReactNode;
  /** Overrides the bell's live count — only used when rendered outside the shell (stories/tests); inside it, the shell's bell is always live. */
  notificationCount?: number;
}

function BackButton({ backHref, onBack, backLabel }: Pick<MerchantPageHeaderProps, "backHref" | "onBack" | "backLabel">) {
  const className =
    "flex h-9 w-9 shrink-0 items-center justify-center border border-catalog-line-strong bg-auth-input-tint text-foreground hover:bg-catalog-chip";
  if (onBack) {
    return (
      <button type="button" onClick={onBack} aria-label={backLabel} className={className}>
        <Icon name="chevron-left" size={20} decorative />
      </button>
    );
  }
  if (!backHref) return null;
  return (
    <Link href={backHref} aria-label={backLabel} className={className}>
      <Icon name="chevron-left" size={20} decorative />
    </Link>
  );
}

/**
 * A merchant page's title row. Inside the back-office shell
 * (`MerchantShell`) it renders nothing in place: its back button, title
 * and pill are portaled into the shell's sticky top header. Outside the
 * shell (Storybook, unit tests) it renders the same row inline, with a
 * bell, so templates still show their title.
 */
export function MerchantPageHeader({
  title,
  backHref = routes.commercant.stocks,
  onBack,
  backLabel = "Retour",
  pill,
  hideTitle = false,
  children,
  notificationCount,
}: MerchantPageHeaderProps) {
  const shell = useMerchantShell();
  const registerPageHeader = shell?.registerPageHeader;

  useLayoutEffect(() => registerPageHeader?.(), [registerPageHeader]);

  const content = (
    <>
      <BackButton backHref={backHref} onBack={onBack} backLabel={backLabel} />
      <h1 className={hideTitle ? "sr-only" : "min-w-0 truncate font-heading text-lg font-semibold text-(--merchant-ink,var(--foreground-strong)) lg:text-2xl"}>{title}</h1>
      {pill && <MerchantHeaderPill {...pill} />}
      {children && <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>}
    </>
  );

  if (shell) return shell.headerSlot ? createPortal(content, shell.headerSlot) : null;

  return (
    <div className="flex min-h-16 items-center gap-3 py-2">
      {content}
      <Link
        href={routes.commercant.orders}
        aria-label="Voir les commandes"
        className="relative ml-auto inline-flex h-11 w-8 shrink-0 items-center justify-center text-foreground-strong"
      >
        <Icon name="bell" size={20} decorative />
        <MerchantPendingOrdersBadge count={notificationCount} />
      </Link>
    </div>
  );
}
