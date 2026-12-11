"use client";

import Link from "next/link";
import { useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useFocusTrap } from "@/src/components/molecules/Dialog/useFocusTrap";

/**
 * The Figma Stocks screens' own building blocks: square-cornered buttons,
 * uppercase status pills, the soft category tag, white panels and the
 * 480px right-hand sheet the overlays (add products, inventory filters,
 * product options) slide in from. Colors measured on the 1:1 PNGs (PIL);
 * the ones that match a global token reuse it, the rest are collected in
 * `STOCK_COLORS` instead of being re-hardcoded across files.
 */
export const STOCK_COLORS = {
  tableHead: "bg-[#faf2f1]",
  rowLine: "border-[#f2ebea]",
  successPill: "bg-[#e0e4df] text-catalog-success",
  warningPill: "bg-[#e7e0c0] text-[#1f1c08]",
  dangerPill: "bg-[#ffdad6] text-[#93000a]",
  creamPill: "border border-[#e9dca7] bg-catalog-badge-cream text-foreground-strong",
  neutralPill: "bg-catalog-chip text-catalog-text-secondary",
  alertCard: "border-[#f1d4d0] bg-[#fbe9e5]",
  creamButtonLine: "border-[#d9d0ab]",
  muted: "text-ink-muted",
  ink: "text-(--merchant-ink,var(--foreground-strong))",
} as const;

// ── Buttons ─────────────────────────────────────────────────────────────────

export type StockButtonTone = "dark" | "cream" | "soft" | "outline" | "danger" | "danger-outline" | "success";
export type StockButtonSize = "lg" | "md" | "sm";

const TONE_CLASSES: Record<StockButtonTone, string> = {
  dark: "bg-foreground text-white shadow-[0_4px_10px_rgb(57_33_31/0.18)] hover:bg-catalog-cta-hover",
  cream: `border ${STOCK_COLORS.creamButtonLine} bg-catalog-badge-cream text-foreground-strong hover:brightness-[0.98]`,
  soft: "border border-catalog-line-strong bg-catalog-chip text-foreground-strong hover:bg-catalog-chip-hover",
  outline: "border border-catalog-line-strong bg-surface text-foreground-strong hover:bg-catalog-chip",
  danger: "bg-catalog-danger text-white hover:brightness-95",
  "danger-outline": "border border-[#f1c9c4] bg-[#fdf1ef] text-catalog-danger hover:bg-[#fbe9e5]",
  success: "bg-catalog-success text-white shadow-[0_4px_10px_rgb(45_75_42/0.2)] hover:brightness-95",
};

const SIZE_CLASSES: Record<StockButtonSize, string> = {
  lg: "min-h-[42px] gap-2.5 px-5 text-[15px]",
  md: "min-h-9 gap-2 px-4 text-sm",
  sm: "min-h-7 gap-1.5 px-3 text-xs",
};

export function stockButtonClass(tone: StockButtonTone = "dark", size: StockButtonSize = "md", className = ""): string {
  return `inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${TONE_CLASSES[tone]} ${SIZE_CLASSES[size]} ${className}`.trim();
}

export interface StockButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: StockButtonTone;
  size?: StockButtonSize;
  icon?: ReactNode;
}

export function StockButton({ tone = "dark", size = "md", icon, children, className = "", type = "button", ...props }: StockButtonProps) {
  return (
    <button type={type} className={stockButtonClass(tone, size, className)} {...props}>
      {icon}
      {children}
    </button>
  );
}

export function StockButtonLink({ href, tone = "dark", size = "md", icon, children, className = "" }: { href: string; tone?: StockButtonTone; size?: StockButtonSize; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={stockButtonClass(tone, size, className)}>
      {icon}
      {children}
    </Link>
  );
}

// ── Pills & tags ────────────────────────────────────────────────────────────

export type StockPillTone = "success" | "warning" | "danger" | "cream" | "neutral";

const PILL_TONES: Record<StockPillTone, string> = {
  success: STOCK_COLORS.successPill,
  warning: STOCK_COLORS.warningPill,
  danger: STOCK_COLORS.dangerPill,
  cream: STOCK_COLORS.creamPill,
  neutral: STOCK_COLORS.neutralPill,
};

/** "EN STOCK", "STOCK BAS (33%)", "INDISPONIBLE", "-19% • PRIX BARRÉ"… */
export function StockPill({ tone, children, icon, className = "" }: { tone: StockPillTone; children: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex max-w-full items-center gap-1 rounded-full whitespace-nowrap px-2.5 py-1 text-xs leading-4 font-bold uppercase ${PILL_TONES[tone]} ${className}`}>
      {icon}
      <span className="min-w-0">{children}</span>
    </span>
  );
}

/** The aisle tag of a table row ("Fruits", "Épicerie sèche"). */
export function CategoryTag({ children }: { children: ReactNode }) {
  return <span className="inline-block rounded-[4px] bg-catalog-chip px-2.5 py-1 text-xs leading-4 font-medium text-catalog-text-secondary">{children}</span>;
}

// ── Panels ──────────────────────────────────────────────────────────────────

/** White card of the fiche produit / alert screens (no radius, soft shadow, like Figma). */
export function StockPanel({ children, className = "", as: Tag = "section" }: { children: ReactNode; className?: string; as?: "section" | "div" }) {
  return <Tag className={`bg-surface p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ${className}`}>{children}</Tag>;
}

/** A panel's title row: icon + Bricolage title (+ optional pill on the right). */
export function StockPanelTitle({ icon, title, aside, level = 2 }: { icon?: ReactNode; title: string; aside?: ReactNode; level?: 2 | 3 }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Heading className={`flex items-center gap-2.5 font-heading text-[22px] leading-7 font-semibold lg:text-[26px] ${STOCK_COLORS.ink}`}>
        {icon}
        {title}
      </Heading>
      {aside}
    </div>
  );
}

/** Tinted inner box of a panel (#faf2f0 + thin border), e.g. "Quantité disponible". */
export function StockInset({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`border border-auth-input-border bg-auth-input-tint p-4 ${className}`}>{children}</div>;
}

/** "1", "2"… dark round step marker of the alert screen. */
export function StepMarker({ step }: { step: number }) {
  return <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground-strong text-xs font-bold text-white">{step}</span>;
}

// ── Right-hand sheet (overlays) ────────────────────────────────────────────

export interface StockSheetProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name — usually the visible title. */
  title: string;
  /** Header content (icon tile, title, subtitle…) left of the close button. */
  header: ReactNode;
  /** Extra header buttons before ✕ (e.g. "Réinitialiser"). */
  headerActions?: ReactNode;
  children: ReactNode;
  /** Sticky footer (Annuler / Continuer). */
  footer?: ReactNode;
}

/**
 * The 480px panel the Figma overlays are drawn as ("Ajouter des produits",
 * "Filtres de l'inventaire", "Options produit"): slides over the page from
 * the right, full height; full screen on mobile. Focus trap + Escape +
 * backdrop click, the same behavior as the design-system `Dialog`.
 */
export function StockSheet({ open, onClose, title, header, headerActions, children, footer }: StockSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(open, onClose, panelRef);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div aria-hidden onClick={onClose} className="absolute inset-0 bg-foreground-strong/40" />
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={title} className="relative flex h-full w-full max-w-[480px] flex-col bg-surface shadow-2xl">
        <div className="flex items-start gap-3 border-b border-(--merchant-line-soft,var(--catalog-line)) px-8 pt-8 pb-5">
          <div className="min-w-0 flex-1">{header}</div>
          {headerActions}
          <button type="button" onClick={onClose} aria-label="Fermer" className="flex h-8 w-8 shrink-0 items-center justify-center border border-catalog-line-strong bg-auth-input-tint text-foreground-strong hover:bg-catalog-chip">
            <Icon name="close" size={16} decorative />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto bg-(--merchant-canvas,var(--background)) px-6 py-6">{children}</div>
        {footer && <div className="flex gap-3 border-t border-(--merchant-line-soft,var(--catalog-line)) bg-surface px-8 py-4">{footer}</div>}
      </div>
    </div>
  );
}

/** Square icon tile of the sheets' headers and option rows. */
export function StockIconTile({ children, tone = "cream", size = 36 }: { children: ReactNode; tone?: "cream" | "chip" | "dark" | "danger" | "success"; size?: number }) {
  const tones = {
    cream: "bg-catalog-badge-cream text-foreground-strong",
    chip: "bg-catalog-chip text-foreground-strong",
    dark: "bg-foreground-strong text-white",
    danger: "bg-[#f8d3cf] text-catalog-danger",
    success: "bg-[#e0e4df] text-catalog-success",
  } as const;
  return (
    <span className={`flex shrink-0 items-center justify-center ${tones[tone]}`} style={{ width: size, height: size }}>
      {children}
    </span>
  );
}
