import type { Media } from "@/src/domain/store-merchandising";
import { parisClock } from "@/src/lib/paris-time";

/**
 * The merchant's own storefront profile — distinct from `merchant.ts`'s
 * `MerchantApplicationInput` (the one-time onboarding form submitted before
 * the account exists). This is the persisted, editable profile shown on the
 * dashboard header and the "Profil" screen.
 */
export interface MerchantStoreAddress {
  city: string;
  postalCode: string;
  country: string;
}

/** 24h "HH:mm" strings — one daily window, not a per-weekday table (no screen in this phase asks for different hours per day). */
export interface MerchantOpeningHours {
  opensAt: string;
  closesAt: string;
}

export interface MerchantStoreProfile {
  /** First name of the person running the counter — greets them on the dashboard ("Bonjour {ownerFirstName}"), distinct from `storeName`. */
  ownerFirstName: string;
  storeName: string;
  slogan?: string;
  address: MerchantStoreAddress;
  /** Null until the shop sets its hours — never a made-up default window. */
  openingHours: MerchantOpeningHours | null;
  coverPhoto: Media;
  galleryPhotos: Media[];
}

export interface OpeningStatus {
  isOpen: boolean;
  /** "Ouvert jusqu'à 20h00" / "Fermé jusqu'à 08h00" — always a real sentence built from `openingHours`, never hardcoded. */
  label: string;
}

function formatHour(time: string): string {
  const [hour, minute] = time.split(":");
  return minute === "00" ? `${hour}h` : `${hour}h${minute}`;
}

/** Minutes since Paris midnight, compared against `openingHours` (Paris wall-clock "HH:MM"). */
export function getOpeningStatus(hours: MerchantOpeningHours, now: Date): OpeningStatus {
  const nowMinutes = parisClock(now).minutesOfDay;
  const [openHour, openMinute] = hours.opensAt.split(":").map(Number);
  const [closeHour, closeMinute] = hours.closesAt.split(":").map(Number);
  const opensAtMinutes = openHour * 60 + openMinute;
  const closesAtMinutes = closeHour * 60 + closeMinute;
  const isOpen = nowMinutes >= opensAtMinutes && nowMinutes < closesAtMinutes;
  return {
    isOpen,
    label: isOpen ? `Ouvert jusqu'à ${formatHour(hours.closesAt)}` : `Fermé jusqu'à ${formatHour(hours.opensAt)}`,
  };
}
