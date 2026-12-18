"use client";

import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";

/** Opens the browser's print dialog, which also offers "Enregistrer au format PDF". */
export function PrintButton({ label, variant = "link" }: { label: string; variant?: "link" | "solid" }) {
  const className =
    variant === "solid"
      ? "inline-flex items-center gap-2 rounded-lg bg-foreground-strong px-4 py-2 text-sm font-semibold text-white print:hidden"
      : "inline-flex items-center gap-2 text-sm text-foreground-strong hover:underline print:hidden";
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      <Icon name="printer" size={16} decorative />
      {label}
    </button>
  );
}

/** Copies a text block (the withdrawal form) to the clipboard. */
export function CopyTextButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        } catch {
          setCopied(false);
        }
      }}
      className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground-strong hover:bg-mk-blush print:hidden"
    >
      {copied && <Icon name="check-circle" size={16} decorative />}
      <span aria-live="polite">{copied ? "Texte copié" : label}</span>
    </button>
  );
}
