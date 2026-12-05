"use client";

import { type ReactNode, useId, useRef } from "react";

export interface PhotoPickButtonProps {
  onPick: (file: File) => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  /** Accessible name when `children` is only an icon. */
  ariaLabel?: string;
}

/** A button that opens the file picker (photos only) and hands back the chosen file — the caller uploads it. */
export function PhotoPickButton({ onPick, children, className = "", disabled = false, ariaLabel }: PhotoPickButtonProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label={ariaLabel ?? "Choisir une photo"}
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPick(file);
          // Picking the same file twice in a row still triggers a change.
          if (inputRef.current) inputRef.current.value = "";
        }}
      />
      <button type="button" className={className} disabled={disabled} aria-label={ariaLabel} onClick={() => inputRef.current?.click()}>
        {children}
      </button>
    </>
  );
}
