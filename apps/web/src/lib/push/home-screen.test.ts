import { describe, expect, it } from "vitest";

import { needsHomeScreenForPush } from "./home-screen";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const IPAD_DESKTOP_MODE = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

describe("needsHomeScreenForPush", () => {
  it("asks iPhone visitors in a browser tab to add the site to their home screen", () => {
    expect(needsHomeScreenForPush({ userAgent: IPHONE, maxTouchPoints: 5, standalone: false })).toBe(true);
  });

  it("recognises an iPad, which reports a Mac user agent with a touch screen", () => {
    expect(needsHomeScreenForPush({ userAgent: IPAD_DESKTOP_MODE, maxTouchPoints: 5, standalone: false })).toBe(true);
    expect(needsHomeScreenForPush({ userAgent: IPAD_DESKTOP_MODE, maxTouchPoints: 0, standalone: false })).toBe(false); // a real Mac
  });

  it("stops asking once opened from the home-screen icon, and never asks elsewhere", () => {
    expect(needsHomeScreenForPush({ userAgent: IPHONE, maxTouchPoints: 5, standalone: true })).toBe(false);
    expect(needsHomeScreenForPush({ userAgent: ANDROID, maxTouchPoints: 5, standalone: false })).toBe(false);
  });
});
