/**
 * Scrolls to the stores section shown at this width: the home renders a
 * desktop and a phone version (one hidden by CSS), both `#nearby-stores`, so a
 * plain anchor would aim at the first one, hidden on phones. False when absent.
 */
export function scrollToVisibleStores(): boolean {
  const target = Array.from(document.querySelectorAll<HTMLElement>("[id='nearby-stores']")).find((element) => element.offsetParent !== null);
  if (!target) return false;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  return true;
}
