import type {
  AddressUpdateOutcome,
  MerchantServiceDto,
} from "@42markets/contracts";
import type { Media } from "@/src/domain/store-merchandising";
import { parisClock, type ParisWeekday } from "@/src/lib/paris-time";

/**
 * The merchant's own storefront profile — distinct from `merchant.ts`'s
 * `MerchantApplicationInput` (the one-time onboarding form submitted before
 * the account exists). This is the persisted, editable profile shown on the
 * dashboard header and the "Profil" screen.
 */
export interface MerchantStoreAddress {
  /** Street line ("18 Rue Gambetta") — optional on older shops. */
  street: string;
  city: string;
  postalCode: string;
  country: string;
}

/** 24h "HH:mm" strings — the shop's first open day's window (legacy single-window view). */
export interface MerchantOpeningHours {
  opensAt: string;
  closesAt: string;
}

export const WEEKDAYS: readonly ParisWeekday[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
];

export const WEEKDAY_LABELS: Record<ParisWeekday, string> = {
  mon: "Lundi",
  tue: "Mardi",
  wed: "Mercredi",
  thu: "Jeudi",
  fri: "Vendredi",
  sat: "Samedi",
  sun: "Dimanche",
};

/** Paris wall-clock window of one day. */
export interface DayWindow {
  open: string;
  close: string;
}

/** The per-weekday table stored on the shop — a missing day means closed (same shape as the contracts' `openingHoursSchema`). */
export type WeeklyHours = Partial<Record<ParisWeekday, DayWindow>>;

export type MerchantShopStatus = "PENDING" | "ACTIVE" | "SUSPENDED";

export interface MerchantStoreProfile {
  /** First name of the person running the counter — greets them on the dashboard ("Bonjour {ownerFirstName}"), distinct from `storeName`. */
  ownerFirstName: string;
  storeName: string;
  /** Free-text presentation shown on the customer store page (stored as the shop's description). */
  slogan?: string;
  /** Public counter phone, "" when not set. */
  phone: string;
  address: MerchantStoreAddress;
  /** Platform-assigned listing area ("Bellevue"…), read-only. */
  neighborhood?: string;
  /** Null until the shop sets its hours — never a made-up default window. */
  openingHours: MerchantOpeningHours | null;
  weeklyHours: WeeklyHours;
  /** Customer visibility: only an ACTIVE shop takes orders. */
  status: MerchantShopStatus;
  coverPhoto: Media;
  galleryPhotos: Media[];
  /** In-store services shown on the listing cards (Relais Colis, Transfert d'argent…). */
  services: MerchantServiceDto[];
  /** A move to another postal code waiting for the platform team — `address` stays the current one meanwhile. */
  pendingAddressChange: PendingAddressChange | null;
}

export interface PendingAddressChange {
  street: string;
  postalCode: string;
  city: string;
  requestedAtIso: string;
}

/**
 * The toast after "Enregistrer", from what the API did with the address
 * (`AddressUpdateOutcome`): a same-postal-code edit is applied and placed on
 * the map; another postal code waits for the team.
 */
export function addressUpdateMessage(outcome: AddressUpdateOutcome): {
  message: string;
  tone: "success" | "info";
} {
  switch (outcome) {
    case "located":
      return {
        message:
          "Profil enregistré. Votre nouvelle adresse est en ligne et la carte est à jour.",
        tone: "success",
      };
    case "not-located":
      return {
        message:
          "Profil enregistré, mais la nouvelle adresse n'a pas été trouvée sur la carte : la position affichée aux clients n'a pas changé. Vérifiez l'adresse.",
        tone: "info",
      };
    case "pending-review":
      return {
        message:
          "Profil enregistré. Votre changement de code postal a été envoyé à l'équipe 42 markets : l'adresse actuelle reste affichée jusqu'à sa validation.",
        tone: "info",
      };
    case "saved":
    case "unchanged":
      return { message: "Profil enregistré.", tone: "success" };
  }
}

export interface OpeningStatus {
  isOpen: boolean;
  /** "Ouvert jusqu'à 20h00" / "Fermé · ouvre à 08h30" — always a real sentence built from the weekly hours, never hardcoded. */
  label: string;
}

/** "20:00" → "20h00" (the Figma pill's spelling). */
export function formatHour(time: string): string {
  const [hour, minute] = time.split(":");
  return `${hour}h${minute}`;
}

function toMinutes(time: string): number {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

/**
 * Today's status from the weekly table (Paris clock): open until today's
 * closing time; before opening, today's opening time; otherwise the next
 * open day ("demain" or the weekday name). `null` when the shop has no
 * hours at all — the caller shows no pill rather than a guess.
 */
export function getOpeningStatus(
  hours: WeeklyHours,
  now: Date,
): OpeningStatus | null {
  const clock = parisClock(now);
  const todayIndex = WEEKDAYS.indexOf(clock.weekday);
  const today = hours[clock.weekday];
  if (today) {
    if (
      clock.minutesOfDay >= toMinutes(today.open) &&
      clock.minutesOfDay < toMinutes(today.close)
    ) {
      return {
        isOpen: true,
        label: `Ouvert jusqu'à ${formatHour(today.close)}`,
      };
    }
    if (clock.minutesOfDay < toMinutes(today.open)) {
      return {
        isOpen: false,
        label: `Fermé · ouvre à ${formatHour(today.open)}`,
      };
    }
  }
  for (let offset = 1; offset <= 7; offset += 1) {
    const day = WEEKDAYS[(todayIndex + offset) % 7];
    const window = hours[day];
    if (window) {
      const when = offset === 1 ? "demain" : WEEKDAY_LABELS[day].toLowerCase();
      return {
        isOpen: false,
        label: `Fermé · ouvre ${when} à ${formatHour(window.open)}`,
      };
    }
  }
  return null;
}

/** First problem in the table, in the merchant's words — `null` when every open day closes after it opens. */
export function validateWeeklyHours(hours: WeeklyHours): string | null {
  for (const day of WEEKDAYS) {
    const window = hours[day];
    if (!window) continue;
    if (!window.open || !window.close)
      return `${WEEKDAY_LABELS[day]} : indiquez l'heure d'ouverture et de fermeture.`;
    if (toMinutes(window.open) >= toMinutes(window.close))
      return `${WEEKDAY_LABELS[day]} : l'heure de fermeture doit suivre l'ouverture.`;
  }
  return null;
}

/** "18 Rue Gambetta, 42000 Saint-Étienne" — empty parts dropped. */
export function formatFullAddress(
  address: Pick<MerchantStoreAddress, "street" | "postalCode" | "city">,
): string {
  const locality = [address.postalCode, address.city].filter(Boolean).join(" ");
  return [address.street, locality].filter(Boolean).join(", ");
}

/**
 * The Localisation card's map: Google's keyless iframe embed geocoding the
 * shop's own saved address, plus the directions link — the same endpoints
 * as the customer store page (`buildMapEmbedUrl` / `buildDirectionsUrl`).
 */
export function buildProfileMapUrls(
  address: Pick<MerchantStoreAddress, "street" | "postalCode" | "city">,
): { embedUrl: string; directionsUrl: string } {
  const query = encodeURIComponent(formatFullAddress(address));
  return {
    embedUrl: `https://maps.google.com/maps?q=${query}&output=embed`,
    directionsUrl: `https://www.google.com/maps/search/?api=1&query=${query}`,
  };
}
