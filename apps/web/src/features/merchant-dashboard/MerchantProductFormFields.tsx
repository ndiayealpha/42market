import type { ReactNode } from "react";

/** Parses "3,50" as well as "3.50" — French keyboards type a comma. */
export function parseDecimal(value: string): number {
  return Number(value.replace(",", ".").trim());
}

/** "3,5" / "3.50" / "12" → integer cents; null when it isn't a positive amount with at most 2 decimals. */
export function parsePriceCents(value: string): number | null {
  const trimmed = value.trim().replace(/\s/g, "").replace("€", "");
  if (!/^\d+([.,]\d{1,2})?$/.test(trimmed)) return null;
  const cents = Math.round(parseDecimal(trimmed) * 100);
  return cents > 0 && cents <= 1_000_000 ? cents : null;
}

/** "" → null (not given); a whole number ≥ 0 → it; anything else → NaN (invalid). */
export function parseOptionalQuantity(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  return /^\d{1,6}$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

/** 250 → "2,50" — what a price field shows back. */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export const FIELD_INPUT =
  "h-11 w-full border border-auth-input-border bg-auth-input-tint px-3.5 text-[15px] text-foreground-strong placeholder:text-auth-placeholder-muted focus:border-foreground-strong focus:outline-none aria-invalid:border-catalog-danger";

export const FIELD_SELECT = `${FIELD_INPUT} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23210d0b%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_12px_center] bg-no-repeat pr-10`;

/** Label + control + error, the product forms' one field layout. The error's id is `${htmlFor}-error` (point `aria-describedby` at it). */
export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  htmlFor: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[13px] font-semibold text-(--merchant-ink,var(--foreground-strong))">
          {label}
        </label>
        {hint && <span className="text-xs text-ink-muted">{hint}</span>}
      </div>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs text-catalog-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** `aria-invalid` + `aria-describedby` for a field with an error. */
export function invalidProps(id: string, error: string | undefined) {
  return error ? { "aria-invalid": true as const, "aria-describedby": `${id}-error` } : {};
}
