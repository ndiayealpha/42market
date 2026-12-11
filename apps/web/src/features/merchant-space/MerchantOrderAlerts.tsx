"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useMerchantStats } from "@/src/hooks/useMerchantOrders";
import { useChimeEnabled, setChimeEnabled } from "@/src/lib/alerts/chime-preference";
import { setFaviconBadge } from "@/src/lib/alerts/favicon-badge";
import { isChimeSupported, isChimeUnlocked, playChime, subscribeChime, unlockChime } from "@/src/lib/alerts/order-chime";
import { titleWithCount } from "@/src/lib/alerts/tab-title";
import { routes } from "@/src/lib/routing/routes";

/** How often the count of orders to accept is re-read, hidden tab included. */
const POLL_EVERY_MS = 20_000;
/** The ring repeats this often while an order still waits for an answer. */
const RING_EVERY_MS = 30_000;

export const ORDERS_TO_ACCEPT_HREF = `${routes.commercant.orders}?filtre=a-preparer&etat=a-accepter`;

/** Whether the browser currently lets the page play the ring (false on the server). */
export function useChimeUnlocked(): boolean {
  return useSyncExternalStore(subscribeChime, isChimeUnlocked, () => false);
}

/**
 * Mounted once by the merchant layout: while new orders wait for the shop's
 * answer, every back-office page shows a red banner, the tab title and icon
 * carry the count, and (once turned on in this browser) a ring repeats until
 * nobody is waiting any more. The count is re-read even in a hidden tab.
 */
export function MerchantOrderAlerts() {
  const { stats } = useMerchantStats({ pollEveryMs: POLL_EVERY_MS });
  const count = stats?.toAcceptCount ?? 0;
  const chimeEnabled = useChimeEnabled();
  const chimeUnlocked = useChimeUnlocked();
  const previousCount = useRef(0);

  // "(2) Commandes | …": re-applied whenever a navigation rewrites the title.
  useEffect(() => {
    const apply = () => {
      const next = titleWithCount(document.title, count);
      if (next !== document.title) document.title = next;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => {
      observer.disconnect();
      document.title = titleWithCount(document.title, 0);
    };
  }, [count]);

  useEffect(() => {
    void setFaviconBadge(count > 0);
  }, [count]);
  useEffect(() => () => void setFaviconBadge(false), []);

  // After a reload the browser keeps the page mute until the next click or key press: use the first one.
  useEffect(() => {
    if (!chimeEnabled || chimeUnlocked) return;
    const unlock = () => void unlockChime();
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
    return () => {
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    };
  }, [chimeEnabled, chimeUnlocked]);

  // Rings at once for a new order, then every RING_EVERY_MS while one waits.
  useEffect(() => {
    const grew = count > previousCount.current;
    previousCount.current = count;
    if (!chimeEnabled || !chimeUnlocked || count === 0) return;
    if (grew) playChime();
    const timer = window.setInterval(playChime, RING_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [count, chimeEnabled, chimeUnlocked]);

  if (count === 0) return null;

  const label = `${count} nouvelle${count > 1 ? "s" : ""} commande${count > 1 ? "s" : ""} à accepter`;
  const chimeAction = !isChimeSupported()
    ? null
    : !chimeEnabled
      ? "Activer la sonnerie"
      : !chimeUnlocked
        ? "Réactiver la sonnerie"
        : null;

  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-catalog-danger px-4 py-3 text-sm font-semibold text-white sm:px-6">
      <Icon name="bell" size={18} decorative />
      <Link href={ORDERS_TO_ACCEPT_HREF} className="flex-1 hover:underline">
        {label} — sans réponse avant l&apos;échéance, elles sont annulées.
      </Link>
      {chimeAction && (
        <button
          type="button"
          onClick={async () => {
            setChimeEnabled(true);
            if (await unlockChime()) playChime();
          }}
          className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-catalog-danger hover:bg-white/90"
        >
          {chimeAction}
        </button>
      )}
      <Link href={ORDERS_TO_ACCEPT_HREF} className="inline-flex items-center gap-1 rounded-lg border border-white/60 px-3 py-1.5 text-xs font-bold hover:bg-white/10">
        Voir
        <Icon name="arrow-right" size={14} decorative />
      </Link>
    </div>
  );
}
