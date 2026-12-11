"use client";

import { createContext, useContext } from "react";

/**
 * Lets a page put its title / back button / status pill into the shell's
 * top header (see `MerchantShell` and `MerchantPageHeader`). `null` outside
 * the shell (stories, unit tests): `MerchantPageHeader` then renders inline.
 */
export interface MerchantShellContextValue {
  /** The header element pages portal into — `null` until the shell has mounted. */
  headerSlot: HTMLElement | null;
  /** Called by `MerchantPageHeader` on mount/unmount, so the shell drops its route-based fallback title. */
  registerPageHeader: () => () => void;
}

export const MerchantShellContext = createContext<MerchantShellContextValue | null>(null);

export function useMerchantShell(): MerchantShellContextValue | null {
  return useContext(MerchantShellContext);
}

/**
 * Colors measured on the Figma merchant frames (PIL, 1:1 renders) that no
 * global token matches. Scoped to the shell as CSS custom properties, so
 * page content inside it can reuse them too (`bg-(--merchant-canvas)`,
 * `border-(--merchant-line)`) instead of re-hardcoding hex values. Every
 * other shell color reuses an existing token (foreground, catalog-*, ...).
 */
export const MERCHANT_SHELL_VARS = {
  "--merchant-canvas": "#f8f3ef", // page background behind the content
  "--merchant-line": "#e5dbda", // sidebar right border, header bottom border
  "--merchant-line-soft": "#eee7e6", // sidebar logo/footer rules, header vertical separator
  "--merchant-ink": "#1e1b1a", // header title, logo wordmark, user name
  "--merchant-count": "#e9e1e0", // inactive nav count badge
  "--merchant-card-line": "#e3d6d4", // sidebar status card border
  "--merchant-avatar-line": "#dccfce", // avatar ring
} as React.CSSProperties;
