"use client";

import { useId, useRef, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useFocusTrap } from "@/src/components/molecules/Dialog/useFocusTrap";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Pinned under the scrolling content (actions). */
  footer?: ReactNode;
}

/**
 * A modal panel sliding up from the bottom of a phone screen (filters…).
 * Focus trap + Escape + backdrop tap close it, as `Dialog` does. Phones and
 * tablets only: hidden from 1024px, where the desktop layouts show the same
 * content in place.
 */
export function BottomSheet({ open, onClose, title, children, footer }: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(open, onClose, sheetRef);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end lg:hidden">
      <div aria-hidden onClick={onClose} className="absolute inset-0 bg-mk-brown/50" />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[85vh] w-full flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-card"
      >
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-mk-line" />
        <div className="flex items-center justify-between px-5 pt-3 pb-2">
          <h2 id={titleId} className="font-heading text-lg font-bold text-mk-brown">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="rounded-full p-2 text-mk-muted hover:bg-mk-page">
            <Icon name="close" size={18} decorative />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pt-2 pb-5">{children}</div>
        {footer && <div className="flex gap-3 border-t border-mk-line/60 px-5 pt-3 pb-4">{footer}</div>}
      </div>
    </div>
  );
}
