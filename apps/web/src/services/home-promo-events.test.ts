import { HOME_PROMO_EVENTS_MAX, type HomePromoEventsRequest, homePromoEventsRequestSchema } from "@42markets/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createHomePromoEventQueue, IMPRESSION_MIN_VISIBLE_MS, watchImpression } from "./home-promo-events";

const RENNES = { lat: 48.11, lng: -1.68 };

describe("the event queue", () => {
  const sent: HomePromoEventsRequest[] = [];
  beforeEach(() => {
    vi.useFakeTimers();
    sent.length = 0;
  });
  afterEach(() => vi.useRealTimers());

  it("sends what was collected in one request after a short wait, with the rounded position", () => {
    const queue = createHomePromoEventQueue((request) => sent.push(request));
    queue.impression("a", RENNES);
    queue.impression("b", RENNES);
    queue.click("a", RENNES);
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(2000);
    expect(sent).toEqual([{ events: [{ promoId: "a", type: "impression" }, { promoId: "b", type: "impression" }, { promoId: "a", type: "click" }], ...RENNES }]);
    expect(homePromoEventsRequestSchema.safeParse(sent[0]).success).toBe(true);
  });

  it("counts a block's impression once for the life of the page, but every click", () => {
    const queue = createHomePromoEventQueue((request) => sent.push(request));
    queue.impression("a", null);
    queue.flush();
    queue.impression("a", null);
    queue.click("a", null);
    queue.click("a", null);
    queue.flush();
    expect(sent).toEqual([{ events: [{ promoId: "a", type: "impression" }] }, { events: [{ promoId: "a", type: "click" }, { promoId: "a", type: "click" }] }]);
  });

  it("sends no position at all when there is none, and one request per position", () => {
    const queue = createHomePromoEventQueue((request) => sent.push(request));
    queue.click("a", null);
    queue.click("b", RENNES);
    queue.flush();
    expect(sent).toEqual([{ events: [{ promoId: "a", type: "click" }] }, { events: [{ promoId: "b", type: "click" }], ...RENNES }]);
  });

  it("never exceeds the API's batch size", () => {
    const queue = createHomePromoEventQueue((request) => sent.push(request));
    for (let index = 0; index < HOME_PROMO_EVENTS_MAX + 5; index++) queue.click(`promo-${index}`, null);
    queue.flush();
    expect(sent.map((request) => request.events.length)).toEqual([HOME_PROMO_EVENTS_MAX, 5]);
    expect(sent.every((request) => homePromoEventsRequestSchema.safeParse(request).success)).toBe(true);
  });

  it("sends nothing when nothing happened", () => {
    const queue = createHomePromoEventQueue((request) => sent.push(request));
    queue.flush();
    vi.advanceTimersByTime(10_000);
    expect(sent).toEqual([]);
  });
});

describe("watching a tile for an impression", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** A fake IntersectionObserver the test drives by hand. */
  function setup() {
    let report: (entry: { intersectionRatio: number }) => void = () => {};
    const observer = { observe: vi.fn(), disconnect: vi.fn() };
    const onSeen = vi.fn();
    const stop = watchImpression({} as Element, onSeen, (onChange) => ((report = onChange), observer));
    return { report: (ratio: number) => report({ intersectionRatio: ratio }), observer, onSeen, stop };
  }

  it("counts a tile that stayed at least half visible for a second, once", () => {
    const { report, onSeen, observer } = setup();
    report(0.5);
    vi.advanceTimersByTime(IMPRESSION_MIN_VISIBLE_MS - 1);
    expect(onSeen).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onSeen).toHaveBeenCalledTimes(1);
    expect(observer.disconnect).toHaveBeenCalled();
  });

  it("doesn't count a tile that was scrolled past: less than half, or less than a second", () => {
    const { report, onSeen } = setup();
    report(0.4);
    vi.advanceTimersByTime(5000);
    report(1);
    vi.advanceTimersByTime(600);
    report(0.3);
    vi.advanceTimersByTime(5000);
    expect(onSeen).not.toHaveBeenCalled();
  });

  it("restarts the second each time the tile comes back, and stops when unmounted", () => {
    const { report, onSeen, stop } = setup();
    report(1);
    vi.advanceTimersByTime(800);
    report(0.2);
    report(0.9);
    vi.advanceTimersByTime(800);
    expect(onSeen).not.toHaveBeenCalled();
    stop();
    vi.advanceTimersByTime(5000);
    expect(onSeen).not.toHaveBeenCalled();
  });
});
