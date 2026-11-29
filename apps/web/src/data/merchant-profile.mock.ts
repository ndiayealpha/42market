import type { MerchantStoreProfile } from "@/src/domain/merchant-profile";

/** The demo merchant's profile — `storeName`/`ownerFirstName` line up with the `commercant@example.com` account (`name: "LoirIvoire"`, see `auth-provider.ts`). */
export const MERCHANT_STORE_PROFILE: MerchantStoreProfile = {
  ownerFirstName: "Sandra",
  storeName: "Épicerie Loirivoire",
  slogan: "Le goût du terroir, au coin de votre rue",
  address: { city: "Paris", postalCode: "42000", country: "FR" },
  openingHours: { opensAt: "08:00", closesAt: "20:00" },
  coverPhoto: { src: "/terroir-senegal-market.jpg", alt: "Devanture de l'Épicerie Loirivoire" },
  galleryPhotos: [
    { src: "/offer-riz-royal-lion.jpg", alt: "Rayon épicerie" },
    { src: "/terroir-senegal-market.jpg", alt: "Fruits et légumes frais" },
  ],
};
