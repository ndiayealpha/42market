/**
 * Scrolls to the stores section shown at this width: the home renders a
 * desktop and a phone version (one hidden by CSS), both `#nearby-stores`, so a
 * plain anchor would aim at the first one, hidden on phones. Focuses the
 * waitlist's e-mail field when that is what the section holds. False when absent.
 */
export function scrollToVisibleStores(): boolean {
  const target = Array.from(document.querySelectorAll<HTMLElement>("[id='nearby-stores']")).find((element) => element.offsetParent !== null);
  if (!target) return false;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  // Out of area the section is the waitlist: put the visitor straight in its e-mail field.
  target.querySelector<HTMLInputElement>("[data-waitlist-email]")?.focus({ preventScroll: true });
  return true;
}
