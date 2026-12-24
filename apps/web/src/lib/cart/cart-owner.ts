/**
 * The account the tab's cart was last synced for (`sessionStorage`, like the
 * cart itself). `CartSync` uses it to tell a reload of a signed-in tab (same
 * account: no merge) from a real sign-in with a cart filled while signed
 * out (merge once) — see `planCartHydration`.
 */
const CART_OWNER_KEY = "42markets-cart-owner";

export function getCartOwner(): string | null {
  try {
    return sessionStorage.getItem(CART_OWNER_KEY);
  } catch {
    return null;
  }
}

export function setCartOwner(userId: string | null): void {
  try {
    if (userId) sessionStorage.setItem(CART_OWNER_KEY, userId);
    else sessionStorage.removeItem(CART_OWNER_KEY);
  } catch {
    // Storage unavailable (private mode quotas…): the cart still works, a reload may merge once more.
  }
}
