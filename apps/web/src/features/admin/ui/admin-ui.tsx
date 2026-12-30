"use client";

import Image from "next/image";
import Link from "next/link";
import { type ReactNode, useEffect, useId, useState } from "react";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import { Dialog } from "@/src/components/molecules/Dialog/Dialog";
import { paginationRange } from "@/src/domain/merchant-orders";
import { isOptimizableSrc } from "@/src/lib/images/image-src";

import { PhotoPreview } from "./photo-preview";

/**
 * The admin space's own building blocks (Figma "Admin page"): rounded
 * white cards on the warm canvas, pill filter tabs, status pills, tables
 * with a pink header row. Colors are the ones measured on the frames —
 * the merchant shell's custom properties (`--merchant-*`) plus a few
 * admin-only tints listed here once.
 */
export const ADMIN_TINTS = {
  /** Table header row, soft panels, inputs. */
  blush: "bg-[#faf2f1]",
  /** Rows / banners needing attention (KYC waiting). */
  cream: "bg-[#fffcf1]",
  /** Rows with an incident. */
  rose: "bg-[#fff5f5]",
} as const;

// ── Cards ────────────────────────────────────────────────────────────────────

export function AdminCard({ children, className = "", as: Tag = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "div" | "article"; "aria-labelledby"?: string }) {
  return (
    <Tag className={`overflow-hidden rounded-xl border border-(--merchant-line) bg-surface ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

export function AdminCardHeader({ title, subtitle, action, id }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-(--merchant-line-soft) px-6 py-5">
      <div className="min-w-0">
        <h2 id={id} className="font-heading text-lg font-semibold text-(--merchant-ink) sm:text-xl">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-ink-muted">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  detail,
  tone = "light",
  badge,
  icon,
  href,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  tone?: "light" | "dark" | "alert";
  badge?: ReactNode;
  icon?: IconName;
  href?: string;
}) {
  const dark = tone === "dark";
  const body = (
    <div
      className={`flex h-full flex-col gap-3 rounded-xl border p-5 transition-shadow ${dark ? "border-transparent bg-[#210d0b] text-white shadow-lg" : "border-(--merchant-line) bg-surface"} ${href ? "hover:shadow-md" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={`text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] ${dark ? "text-white/80" : "text-ink-muted"}`}>{label}</p>
        {badge}
        {icon && <Icon name={icon} size={20} decorative className={tone === "alert" ? "text-catalog-danger" : "text-(--merchant-ink)"} />}
      </div>
      <p className={`font-heading text-[clamp(26px,2.6vw,32px)] font-bold leading-none tracking-[-0.02em] ${dark ? "text-white" : tone === "alert" ? "text-catalog-danger" : "text-(--merchant-ink)"}`}>{value}</p>
      {detail && <div className={`text-[13px] leading-5 ${dark ? "text-white/85" : "text-ink-muted"}`}>{detail}</div>}
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong">
      {body}
    </Link>
  ) : (
    body
  );
}

// ── Pills & tabs ─────────────────────────────────────────────────────────────

export type AdminPillTone = "success" | "warning" | "danger" | "neutral" | "dark" | "info";

const PILL_TONES: Record<AdminPillTone, string> = {
  success: "bg-[#e0e4df] text-[#2d4b2a]",
  warning: "border border-[#e3dabd] bg-[#fff7d6] text-[#3c2925]",
  danger: "bg-[#ffdad6] text-[#93000a]",
  neutral: "bg-[#efe9e8] text-[#655958]",
  dark: "bg-foreground text-white",
  info: "bg-[#e3ecf5] text-[#1f3b57]",
};

export function AdminPill({ tone, children, dot = false, className = "" }: { tone: AdminPillTone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5 ${PILL_TONES[tone]} ${className}`}>
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export interface FilterOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  /** cream = needs attention, danger = incidents. */
  tone?: "cream" | "danger";
}

/** Figma's row of square-ish tabs ("Toutes (17)", "En attente KYC (3)"…). */
export function FilterTabs<T extends string>({ options, value, onChange, label }: { options: FilterOption<T>[]; value: T; onChange: (value: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        const tone = selected
          ? "border-foreground bg-foreground text-white"
          : option.tone === "cream" && option.count
            ? "border-[#fff7d6] bg-[#fff7d6] text-foreground-strong"
            : option.tone === "danger" && option.count
              ? "border-[#ffdad6] bg-[#ffdad6] text-[#93000a]"
              : "border-(--merchant-line) bg-surface text-foreground-strong hover:bg-[#faf2f1]";
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.value)}
            className={`h-10 rounded-md border px-4 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong sm:h-11 sm:text-[15px] ${tone}`}
          >
            {option.label}
            {option.count !== undefined && <span className="tabular-nums"> ({option.count})</span>}
          </button>
        );
      })}
    </div>
  );
}

// ── Inputs ───────────────────────────────────────────────────────────────────

/** Debounced search box (300 ms): `onSearch` gets the trimmed text. */
export function AdminSearch({ placeholder, value, onSearch, label }: { placeholder: string; value: string; onSearch: (value: string) => void; label: string }) {
  const [text, setText] = useState(value);
  const id = useId();
  useEffect(() => {
    const timer = setTimeout(() => {
      if (text.trim() !== value) onSearch(text.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [text, value, onSearch]);
  return (
    <div className="relative w-full sm:w-72">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Icon name="search" size={18} decorative className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
      <input
        id={id}
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-md border border-(--merchant-line) bg-[#fffbfa] pl-10 pr-3 text-sm text-foreground-strong placeholder:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong"
      />
    </div>
  );
}

// ── Tables ───────────────────────────────────────────────────────────────────

export function AdminTable({ children, caption, minWidth = 760 }: { children: ReactNode; caption: string; minWidth?: number }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm" style={{ minWidth }}>
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export function Th({ children, align = "left", className = "" }: { children?: ReactNode; align?: "left" | "right" | "center"; className?: string }) {
  return (
    <th
      scope="col"
      className={`bg-[#faf2f1] px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#665a58] ${align === "right" ? "text-right" : align === "center" ? "text-center" : ""} ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({ children, align = "left", className = "" }: { children?: ReactNode; align?: "left" | "right" | "center"; className?: string }) {
  return <td className={`px-6 py-4 align-middle ${align === "right" ? "text-right" : align === "center" ? "text-center" : ""} ${className}`}>{children}</td>;
}

export function rowTone(tone: "cream" | "rose" | null, selected = false): string {
  if (selected) return "bg-[#f3ebe9]";
  return tone === "cream" ? ADMIN_TINTS.cream : tone === "rose" ? ADMIN_TINTS.rose : "bg-surface";
}

/** "1 à 20 sur 312 commandes" + Précédent / pages / Suivant, from an offset cursor. */
export function AdminPagination({ cursor, limit, totalCount, shownCount, noun, onCursorChange }: { cursor: number; limit: number; totalCount: number; shownCount: number; noun: [string, string]; onCursorChange: (cursor: number) => void }) {
  if (totalCount === 0) return null;
  const page = Math.floor(cursor / limit) + 1;
  const pageCount = Math.max(1, Math.ceil(totalCount / limit));
  const pager =
    "flex h-8 min-w-8 items-center justify-center rounded-md border border-(--merchant-line) px-3 text-[13px] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-(--merchant-line-soft) px-6 py-4">
      <p className="text-[13px] text-ink-muted" aria-live="polite">
        <strong className="font-semibold text-foreground-strong">
          {cursor + 1} à {cursor + shownCount}
        </strong>{" "}
        sur <strong className="font-semibold text-foreground-strong">{totalCount}</strong> {totalCount > 1 ? noun[1] : noun[0]}
      </p>
      {pageCount > 1 && (
        <nav aria-label={`Pagination des ${noun[1]}`} className="flex items-center gap-1.5">
          <button type="button" onClick={() => onCursorChange(Math.max(0, cursor - limit))} disabled={page <= 1} className={`${pager} bg-surface`}>
            Précédent
          </button>
          {paginationRange(page, pageCount).map((entry, index) =>
            entry === null ? (
              <span key={`gap-${index}`} className="px-1 text-ink-muted" aria-hidden>
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => onCursorChange((entry - 1) * limit)}
                aria-current={entry === page ? "page" : undefined}
                className={`${pager} ${entry === page ? "border-foreground bg-foreground text-white" : "bg-surface"}`}
              >
                {entry}
              </button>
            )
          )}
          <button type="button" onClick={() => onCursorChange(cursor + limit)} disabled={page >= pageCount} className={`${pager} bg-surface`}>
            Suivant
          </button>
        </nav>
      )}
    </div>
  );
}

// ── States ───────────────────────────────────────────────────────────────────

export function AdminEmpty({ title, children, icon = "archive" }: { title: string; children?: ReactNode; icon?: IconName }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#faf2f1] text-ink-muted">
        <Icon name={icon} size={22} decorative />
      </span>
      <p className="font-semibold text-foreground-strong">{title}</p>
      {children && <p className="max-w-md text-sm text-ink-muted">{children}</p>}
    </div>
  );
}

export function AdminError({ onRetry, children = "Impossible de charger ces données." }: { onRetry?: () => void; children?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ffdad6] bg-[#fff5f5] px-5 py-4 text-sm text-[#93000a]">
      <span className="flex items-center gap-2">
        <Icon name="help-circle" size={18} decorative />
        {children}
      </span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="rounded-md border border-current px-3 py-1 text-[13px] font-semibold hover:bg-white">
          Réessayer
        </button>
      )}
    </div>
  );
}

/** Placeholder rows while a table loads (keeps the layout from jumping). */
export function AdminSkeletonRows({ rows = 5, columns }: { rows?: number; columns: number }) {
  return (
    <tbody aria-hidden>
      {Array.from({ length: rows }, (_, row) => (
        <tr key={row} className="border-t border-(--merchant-line-soft)">
          {Array.from({ length: columns }, (__, column) => (
            <td key={column} className="px-6 py-4">
              <span className="block h-4 w-full max-w-[160px] animate-pulse rounded bg-[#f1e9e7] motion-reduce:animate-none" />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

export function AdminSkeletonBlock({ className = "h-32" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-xl bg-[#f1e9e7] motion-reduce:animate-none ${className}`} />;
}

// ── Confirmation ─────────────────────────────────────────────────────────────

/**
 * Sensitive actions (suspend a shop, disable an account) go through this:
 * what will happen, an optional reason, then an explicit confirm button.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  tone = "danger",
  pending,
  confirmDisabled = false,
  onConfirm,
  onClose,
  reasonLabel,
  reason,
  onReasonChange,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  tone?: "danger" | "dark";
  pending: boolean;
  /** A condition of the confirmation isn't met yet (e.g. an e-mail to type). */
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  reasonLabel?: string;
  reason?: string;
  onReasonChange?: (value: string) => void;
}) {
  const id = useId();
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm();
        }}
      >
        <div className="text-sm leading-6 text-ink-muted">{children}</div>
        {reasonLabel && onReasonChange && (
          <div className="flex flex-col gap-1">
            <label htmlFor={id} className="text-sm font-semibold text-foreground-strong">
              {reasonLabel}
            </label>
            <textarea
              id={id}
              rows={3}
              maxLength={500}
              value={reason ?? ""}
              onChange={(event) => onReasonChange(event.target.value)}
              className="rounded-md border border-(--merchant-line,#e5dbda) bg-[#fffbfa] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong"
            />
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-md border border-[#e5dbda] bg-surface px-4 text-sm font-semibold text-foreground-strong hover:bg-[#faf2f1]">
            Annuler
          </button>
          <button
            type="submit"
            disabled={pending || confirmDisabled}
            className={`h-10 rounded-md px-4 text-sm font-semibold text-white disabled:opacity-60 ${tone === "danger" ? "bg-[#93000a] hover:brightness-110" : "bg-foreground hover:bg-catalog-cta-hover"}`}
          >
            {pending ? "En cours…" : confirmLabel}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// ── Buttons ──────────────────────────────────────────────────────────────────

const BUTTON_TONES = {
  dark: "bg-foreground text-white hover:bg-catalog-cta-hover",
  outline: "border border-[#d9cfcd] bg-surface text-foreground-strong hover:bg-[#faf2f1]",
  cream: "border border-[#e3dabd] bg-[#fff7d6] text-foreground-strong hover:brightness-95",
  "danger-outline": "border border-[#c9a3a3] bg-surface text-[#93000a] hover:bg-[#fff5f5]",
} as const;

export function adminButtonClass(tone: keyof typeof BUTTON_TONES, size: "sm" | "md" | "lg" = "md", className = ""): string {
  const sizes = { sm: "h-8 px-3 text-[13px]", md: "h-10 px-4 text-sm", lg: "h-12 px-5 text-[15px]" };
  return `inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong disabled:pointer-events-none disabled:opacity-50 ${BUTTON_TONES[tone]} ${sizes[size]} ${className}`.trim();
}

/** Initials avatar (no fabricated photo). */
export function Initials({ name, size = 40 }: { name: string; size?: number }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join("") || "?";
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full border border-(--merchant-avatar-line,#dccfce) bg-[#faf2f1] text-[13px] font-semibold text-(--merchant-ink,#1e1b1a)"
    >
      {initials}
    </span>
  );
}

/** A small product/shop thumbnail, or an empty framed square when there's no photo. With `previewName`, hovering or focusing it previews the photo as the site shows it. */
export function Thumb({ src, alt = "", size = 40, previewName }: { src: string | null; alt?: string; size?: number; previewName?: string }) {
  const thumb = (
    <span style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-(--merchant-line) bg-surface">
      {/* Resized by next/image (lazy, ~2× the box): admin lists show hundreds of these, never the multi-MB original. */}
      {src && isOptimizableSrc(src) ? (
        <Image src={src} alt={alt} width={size} height={size} quality={60} className="h-full w-full object-cover" />
      ) : src ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote or local-preview source next/image can't fetch
        <img src={src} alt={alt} loading="lazy" decoding="async" className="h-full w-full object-cover" />
      ) : (
        <Icon name="store" size={size / 2.2} decorative className="text-ink-muted" />
      )}
    </span>
  );
  return src && previewName ? (
    <PhotoPreview src={src} name={previewName}>
      {thumb}
    </PhotoPreview>
  ) : (
    thumb
  );
}
