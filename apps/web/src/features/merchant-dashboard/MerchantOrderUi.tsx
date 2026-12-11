import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { closedOrderLabel, computePackingProgress, type MerchantOrder } from "@/src/domain/merchant-orders";
import { formatTime } from "@/src/lib/format";

/**
 * The order screens' own small pieces (Figma "espace épicier"): square
 * buttons, status pills and white panels. The design-system `Button` is
 * the rounded customer-side CTA; these are the back-office's flat,
 * square-cornered ones.
 */
export type MerchantButtonTone = "dark" | "outline" | "soft" | "success" | "cream" | "danger-outline";

const TONES: Record<MerchantButtonTone, string> = {
  dark: "bg-foreground text-white shadow-card hover:bg-catalog-cta-hover",
  outline: "border border-(--merchant-line) bg-surface text-foreground-strong hover:bg-auth-input-tint",
  soft: "border border-(--merchant-line) bg-auth-input-tint text-foreground-strong hover:bg-catalog-chip",
  success: "bg-catalog-success text-white hover:brightness-110",
  cream: "border border-catalog-badge-gold/25 bg-catalog-badge-cream text-foreground-strong hover:brightness-95",
  "danger-outline": "border border-(--merchant-line) bg-surface text-catalog-danger hover:bg-catalog-danger/5",
};

const SIZES = {
  sm: "h-8 gap-1.5 px-3 text-[13px]",
  md: "h-10 gap-2 px-4 text-sm",
  lg: "h-12 gap-2.5 px-6 text-[15px]",
} as const;

export function merchantButtonClass(tone: MerchantButtonTone, size: keyof typeof SIZES = "md", className = ""): string {
  return `inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong disabled:pointer-events-none disabled:opacity-50 ${TONES[tone]} ${SIZES[size]} ${className}`.trim();
}

interface MerchantActionProps {
  tone: MerchantButtonTone;
  size?: keyof typeof SIZES;
  icon?: ReactNode;
  className?: string;
  /** Optional for an icon-only button (then give it an `aria-label`). */
  children?: ReactNode;
}

export function MerchantButton({ tone, size = "md", icon, className = "", children, type = "button", ...props }: MerchantActionProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={merchantButtonClass(tone, size, className)} {...props}>
      {icon}
      {children}
    </button>
  );
}

export function MerchantButtonLink({ tone, size = "md", icon, className = "", children, href, ...props }: MerchantActionProps & { href: string; "aria-label"?: string }) {
  return (
    <Link href={href} className={merchantButtonClass(tone, size, className)} {...props}>
      {icon}
      {children}
    </Link>
  );
}

/** White content panel of the order screens (Figma: square, no shadow, on the warm canvas). */
export function MerchantPanel({ children, className = "", as: Tag = "section" }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" }) {
  return <Tag className={`bg-surface ${className}`}>{children}</Tag>;
}

export type OrderPillTone = "cream" | "progress" | "ready" | "done" | "danger" | "neutral";

const PILL_TONES: Record<OrderPillTone, string> = {
  cream: "border border-catalog-badge-gold/30 bg-catalog-badge-cream text-foreground",
  progress: "bg-catalog-badge-gold/25 text-foreground",
  ready: "bg-catalog-success/15 text-catalog-success",
  done: "bg-catalog-success/15 text-catalog-success",
  danger: "bg-catalog-danger/15 text-catalog-danger",
  neutral: "bg-catalog-line-light text-ink-muted",
};

export function OrderPill({ tone, icon, children, className = "" }: { tone: OrderPillTone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-4 ${PILL_TONES[tone]} ${className}`}>
      {icon}
      {children}
    </span>
  );
}

/** The table's status cell: what the counter needs to know at a glance, with the packing progress while it's being prepared. */
export function OrderStatusCell({ order }: { order: MerchantOrder }) {
  switch (order.status) {
    case "a-accepter":
      return (
        <span className="flex w-fit flex-col gap-1">
          <OrderPill tone="danger" className="uppercase tracking-wide">
            À accepter
          </OrderPill>
          {order.acceptanceDeadlineIso && <span className="text-xs font-semibold text-catalog-danger">avant {formatTime(order.acceptanceDeadlineIso)}</span>}
        </span>
      );
    case "a-preparer":
      return (
        <OrderPill tone="cream" className="uppercase tracking-wide">
          À préparer
        </OrderPill>
      );
    case "en-preparation": {
      const progress = computePackingProgress(order);
      return (
        <span className="flex w-fit flex-col gap-1.5">
          <OrderPill tone="progress" className="uppercase tracking-wide">
            En cours ({progress.percent}%)
          </OrderPill>
          <span
            role="progressbar"
            aria-label={`Emballage de la commande ${order.number}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            className="block h-1.5 w-28 rounded-full bg-catalog-chip"
          >
            <span className="block h-full rounded-full bg-foreground" style={{ width: `${progress.percent}%` }} />
          </span>
        </span>
      );
    }
    case "pret":
      return (
        <OrderPill tone="ready" className="max-w-[118px] uppercase tracking-wide">
          Prêt en boutique
        </OrderPill>
      );
    case "termine":
      return (
        <OrderPill tone="neutral" className="uppercase tracking-wide">
          Terminée
        </OrderPill>
      );
    case "refuse":
      return (
        <OrderPill tone="danger" className="uppercase tracking-wide">
          {closedOrderLabel(order)}
        </OrderPill>
      );
  }
}

/** Customer avatar: the name's initials on the warm chip color (Figma rows) — no customer photos exist. */
export function OrderAvatar({ name, size = 40, className = "" }: { name: string; size?: number; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-catalog-chip font-heading text-sm font-bold text-foreground ${className}`}
      style={{ width: size, height: size }}
    >
      {initials}
    </span>
  );
}

/** Big, round success/send badge of the confirmation screens (Figma: green disc in a pale ring, two little stars). */
export function OrderSuccessBadge({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="relative flex h-28 w-28 items-center justify-center rounded-full bg-catalog-chip-hover">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-catalog-success text-white">{children}</span>
      <Star className="absolute -right-1 top-1 text-catalog-success/80" size={18} />
      <Star className="absolute -left-1 bottom-3 text-foreground" size={14} />
    </span>
  );
}

function Star({ className, size }: { className: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className}>
      <path d="M12 2l2.9 6.6 7.1.7-5.4 4.8 1.6 7L12 17.3 5.8 21.1l1.6-7L2 9.3l7.1-.7L12 2z" fill="currentColor" />
    </svg>
  );
}

/** What an order screen shows before its order arrives: the panels' skeleton, or the error with a retry. */
export function OrderScreenFallback({ isError, onRetry }: { isError: boolean; onRetry: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-[896px] flex-col gap-6 px-4 py-6 sm:px-6 xl:px-0 xl:py-8">
      <AsyncSection
        isLoading={!isError}
        isError={isError}
        onRetry={onRetry}
        skeleton={
          <div className="flex flex-col gap-6" aria-busy="true" aria-label="Chargement de la commande">
            <Skeleton width="100%" height={180} radius="md" />
            <Skeleton width="100%" height={260} radius="md" />
          </div>
        }
      >
        {null}
      </AsyncSection>
    </div>
  );
}
