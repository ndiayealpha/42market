"use client";

import { useEffect, useState } from "react";

/**
 * There is no web API for "is the on-screen keyboard open" — the common
 * heuristic (used here) is tracking whether a text-entry element
 * currently has focus, which is what actually triggers it on mobile.
 * Shared by every fixed-bottom tab bar (`BottomNav`, `MerchantBottomNav`)
 * so it hides itself rather than fighting the keyboard for space.
 */
export function useIsTextInputFocused(): boolean {
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    function isTextEntry(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
    }

    function handleFocusIn(event: FocusEvent) {
      if (isTextEntry(event.target)) setFocused(true);
    }
    function handleFocusOut(event: FocusEvent) {
      if (isTextEntry(event.target)) setFocused(false);
    }

    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);
    return () => {
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
    };
  }, []);

  return focused;
}
