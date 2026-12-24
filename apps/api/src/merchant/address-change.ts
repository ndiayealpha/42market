import type { UpdateMerchantProfileRequest } from "@42markets/contracts";

export interface ShopAddress {
  street: string | null;
  postalCode: string | null;
  city: string;
}

/**
 * What a profile save does with the address:
 * - `keep`: nothing new (the form always sends the whole address);
 * - `apply`: same postal code — saved at once, then placed on the map again;
 * - `review`: another postal code — the shop moves to another area, so the
 *   platform team approves it first (the current address stays meanwhile).
 * A shop the team hasn't approved yet (PENDING) is reviewed as a whole at
 * approval: its address always applies directly there (`apply`, no review).
 */
export function planAddressUpdate(
  current: ShopAddress,
  next: UpdateMerchantProfileRequest["address"],
  shopStatus: "PENDING" | "ACTIVE" | "SUSPENDED"
): { kind: "keep" } | { kind: "apply" | "review"; address: ShopAddress } {
  if (!next) return { kind: "keep" };
  const address: ShopAddress = {
    // `undefined` = "street not sent": keep the current one.
    street: next.street === undefined ? current.street : normalizeText(next.street),
    postalCode: next.postalCode.trim(),
    city: next.city.trim(),
  };
  if (sameAddress(current, address)) return { kind: "keep" };
  if (shopStatus === "PENDING") return { kind: "apply", address };
  return { kind: (current.postalCode ?? "").trim() === address.postalCode ? "apply" : "review", address };
}

export function sameAddress(a: ShopAddress, b: ShopAddress): boolean {
  return (
    (normalizeText(a.street) ?? "").toLowerCase() === (normalizeText(b.street) ?? "").toLowerCase() &&
    (a.postalCode ?? "").trim() === (b.postalCode ?? "").trim() &&
    a.city.trim().toLowerCase() === b.city.trim().toLowerCase()
  );
}

function normalizeText(value: string | null): string | null {
  const trimmed = value?.trim().replace(/\s+/g, " ");
  return trimmed ? trimmed : null;
}
