"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";

export interface InfoBubbleProps {
  /** Accessible name of the ⓘ button ("Comment cette liste est établie"). */
  label: string;
  children: ReactNode;
}

/**
 * An ⓘ button that opens a small speech bubble under it, anchored on its
 * right edge. Tap/click toggles; tapping elsewhere or Escape closes it.
 */
export function InfoBubble({ label, children }: InfoBubbleProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const bubbleId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={bubbleId}
        onClick={() => setOpen((value) => !value)}
        className={`flex size-9 items-center justify-center rounded-full border transition-colors ${
          open ? "border-mk-brown bg-mk-brown text-white" : "border-mk-line bg-white text-mk-brown"
        } outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown`}
      >
        <Icon name="help-circle" size={18} decorative />
      </button>
      <div
        id={bubbleId}
        role="status"
        hidden={!open}
        className="absolute top-full right-0 z-30 mt-3 w-[min(300px,calc(100vw-2rem))] rounded-2xl bg-mk-brown px-4 py-3 text-sm leading-relaxed text-white shadow-card"
      >
        {/* The bubble's tail, under the button. */}
        <span aria-hidden className="absolute -top-1.5 right-3 size-3 rotate-45 bg-mk-brown" />
        {children}
      </div>
    </div>
  );
}
