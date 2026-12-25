import { HOME_PROMO_EVENTS_MAX, type HomePromoEventsRequest } from "@42markets/contracts";

type Position = { lat: number; lng: number } | null;
type Send = (request: HomePromoEventsRequest) => void;

/** A tile counts as seen once ≥ 50 % of it has been on screen for 1 second. */
export const IMPRESSION_MIN_VISIBLE_RATIO = 0.5;
export const IMPRESSION_MIN_VISIBLE_MS = 1000;
/** Events wait this long to leave together in one request. */
const FLUSH_DELAY_MS = 2000;

/**
 * Collects the page's impressions and clicks and sends them in batches. An
 * impression is counted once per block for the life of the page; every click
 * counts. Events carry the rounded position they were seen at (the API only
 * keeps the zone it falls in); a batch never exceeds the API's limit.
 */
export function createHomePromoEventQueue(send: Send, delayMs = FLUSH_DELAY_MS) {
  const seen = new Set<string>();
  let pending: Array<{ promoId: string; type: "impression" | "click"; position: Position }> = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  function flush() {
    clearTimeout(timer);
    timer = undefined;
    const batch = pending;
    pending = [];
    const byPosition = new Map<string, typeof batch>();
    for (const event of batch) {
      const key = event.position ? `${event.position.lat},${event.position.lng}` : "";
      byPosition.set(key, [...(byPosition.get(key) ?? []), event]);
    }
    for (const group of byPosition.values()) {
      const { position } = group[0]!;
      for (let start = 0; start < group.length; start += HOME_PROMO_EVENTS_MAX) {
        const events = group.slice(start, start + HOME_PROMO_EVENTS_MAX).map(({ promoId, type }) => ({ promoId, type }));
        send({ events, ...(position ?? {}) });
      }
    }
  }

  function add(promoId: string, type: "impression" | "click", position: Position) {
    pending.push({ promoId, type, position });
    timer ??= setTimeout(flush, delayMs);
  }

  return {
    impression(promoId: string, position: Position) {
      if (seen.has(promoId)) return;
      seen.add(promoId);
      add(promoId, "impression", position);
    },
    click: (promoId: string, position: Position) => add(promoId, "click", position),
    flush,
  };
}

/** `sendBeacon` survives the page being left (an external link, a closing tab); `fetch` with `keepalive` is the fallback. Never throws, never waits. */
function send(request: HomePromoEventsRequest) {
  const url = "/api/home-promos/events";
  const body = JSON.stringify(request);
  try {
    if (navigator.sendBeacon?.(url, new Blob([body], { type: "application/json" }))) return;
    void fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {
    // Measuring must never get in the visitor's way.
  }
}

let shared: ReturnType<typeof createHomePromoEventQueue> | undefined;

/** The page's one queue; whatever is waiting leaves when the tab is hidden or closed. */
export function homePromoEvents() {
  if (!shared) {
    shared = createHomePromoEventQueue(send);
    document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && shared?.flush());
    window.addEventListener("pagehide", () => shared?.flush());
  }
  return shared;
}

/** The part of `IntersectionObserver` the watcher uses — swappable in tests. */
type ObserverFactory = (onChange: (entry: { intersectionRatio: number }) => void, threshold: number[]) => { observe(element: Element): void; disconnect(): void };

const browserObserver: ObserverFactory = (onChange, threshold) =>
  new IntersectionObserver((entries) => entries.forEach(onChange), { threshold });

/**
 * Calls `onSeen` once when `element` has been ≥ 50 % visible for 1 second
 * without interruption; returns the function that stops watching.
 */
export function watchImpression(element: Element, onSeen: () => void, observe: ObserverFactory = browserObserver): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const observer = observe(
    (entry) => {
      if (entry.intersectionRatio >= IMPRESSION_MIN_VISIBLE_RATIO) {
        timer ??= setTimeout(() => {
          observer.disconnect();
          onSeen();
        }, IMPRESSION_MIN_VISIBLE_MS);
      } else {
        clearTimeout(timer);
        timer = undefined;
      }
    },
    [0, IMPRESSION_MIN_VISIBLE_RATIO, 1]
  );
  observer.observe(element);
  return () => {
    clearTimeout(timer);
    observer.disconnect();
  };
}
