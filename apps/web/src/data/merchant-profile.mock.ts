import type { MerchantStoreProfile } from "@/src/domain/merchant-profile";

/** The demo merchant's profile — `storeName`/`ownerFirstName` line up with the `commercant@example.com` account (`name: "LoirIvoire"`, see `auth-provider.ts`). */
export const MERCHANT_STORE_PROFILE: MerchantStoreProfile = {
  ownerFirstName: "Sandra",
  storeName: "Épicerie Loirivoire",
  slogan: "Le goût du terroir, au coin de votre rue",
  phone: "04 77 12 34 56",
  address: {
    street: "18 Rue Gambetta",
    city: "Saint-Étienne",
    postalCode: "42000",
    country: "France",
  },
  openingHours: { opensAt: "08:00", closesAt: "20:00" },
  weeklyHours: Object.fromEntries(
    (["mon", "tue", "wed", "thu", "fri", "sat"] as const).map((day) => [
      day,
      { open: "08:00", close: "20:00" },
    ]),
  ),
  status: "ACTIVE",
  coverPhoto: {
    src: "/terroir-senegal-market.jpg",
    alt: "Devanture de l'Épicerie Loirivoire",
  },
  galleryPhotos: [
    { src: "/offer-riz-royal-lion.jpg", alt: "Rayon épicerie" },
    { src: "/terroir-senegal-market.jpg", alt: "Fruits et légumes frais" },
  ],
  services: ["point-relais-colis"],
  pendingAddressChange: null,
};
