"use client";

import { useEffect, useRef, useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";

export interface SearchInputProps {
  defaultValue: string;
  onDebouncedChange: (value: string) => void;
  /** Visually hidden accessible name — there's no visible `<label>` for this field. */
  label: string;
  placeholder: string;
  debounceMs?: number;
  className?: string;
  /** "merchant-header": the back-office top bar's square, tinted field (46px, Figma "Rechercher une commande…"). Defaults to the rounded pill. */
  variant?: "default" | "merchant-header";
  /** Defaults to "favorites-search" (its first use) — pass one when another search field can share the page. */
  id?: string;
}

const VARIANT_CLASSES = {
  default: { icon: "left-3", input: "h-9 w-full rounded-full border border-border bg-surface pl-9 pr-4 text-sm text-foreground-strong placeholder:text-muted-foreground" },
  "merchant-header": {
    icon: "left-3.5 !size-5",
    input: "h-[46px] w-full border border-(--merchant-line,var(--border)) bg-auth-input-tint pl-11 pr-4 text-base text-foreground-strong placeholder:text-ink-muted",
  },
} as const;

/** A debounced `type="search"` field with a visually-hidden label — nothing like it existed before (Phase 0 audit). */
export function SearchInput({ defaultValue, onDebouncedChange, label, placeholder, debounceMs = 300, className = "", variant = "default", id = "favorites-search" }: SearchInputProps) {
  const styles = VARIANT_CLASSES[variant];
  const [value, setValue] = useState(defaultValue);
  const [syncedDefaultValue, setSyncedDefaultValue] = useState(defaultValue);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Resets the field when `defaultValue` changes for a reason OTHER than this component's own
  // typing (e.g. "Réinitialiser les filtres") — adjusting state during render, not in an effect.
  if (defaultValue !== syncedDefaultValue) {
    setSyncedDefaultValue(defaultValue);
    setValue(defaultValue);
  }

  function handleChange(nextValue: string) {
    setValue(nextValue);
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => onDebouncedChange(nextValue), debounceMs);
  }

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  return (
    <span className={`relative inline-flex items-center ${className}`}>
      <Icon name="search" size={16} className={`pointer-events-none absolute text-muted-foreground ${styles.icon}`} decorative />
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        placeholder={placeholder}
        className={styles.input}
      />
    </span>
  );
}
