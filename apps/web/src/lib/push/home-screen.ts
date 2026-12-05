/** What the browser tells us about itself, to tell an iPhone/iPad visitor how to get web push. */
export interface DeviceSignals {
  userAgent: string;
  /** `navigator.maxTouchPoints` — iPadOS reports a Mac user agent, but a touch screen. */
  maxTouchPoints: number;
  /** Opened from a home-screen icon (`display-mode: standalone`, or Safari's `navigator.standalone`). */
  standalone: boolean;
}

/**
 * True on an iPhone/iPad browsing in a tab: Safari only offers web push to a
 * site added to the home screen (iOS 16.4+) and opened from that icon, so
 * the right hint there is "add it to your home screen", not "unsupported".
 */
export function needsHomeScreenForPush({ userAgent, maxTouchPoints, standalone }: DeviceSignals): boolean {
  if (standalone) return false;
  const iPhoneOrIPod = /iPhone|iPod/.test(userAgent);
  const iPad = /iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  return iPhoneOrIPod || iPad;
}

/** Reads the live signals — browser only. */
export function readDeviceSignals(): DeviceSignals {
  const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean };
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone: window.matchMedia?.("(display-mode: standalone)").matches === true || navigatorWithStandalone.standalone === true,
  };
}
