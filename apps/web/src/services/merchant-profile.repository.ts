import type { MerchantProfileDto } from "@42markets/contracts";

import type { MerchantStoreProfile } from "@/src/domain/merchant-profile";
import { merchantApi } from "@/src/lib/backend/merchant-api";

export interface MerchantProfileRepository {
  getProfile(): Promise<MerchantStoreProfile>;
  updateProfile(patch: Partial<MerchantStoreProfile>): Promise<MerchantStoreProfile>;
}

function toProfile(dto: MerchantProfileDto): MerchantStoreProfile {
  return {
    ownerFirstName: dto.ownerFirstName,
    storeName: dto.storeName,
    slogan: dto.slogan ?? undefined,
    address: { city: dto.address.city, postalCode: dto.address.postalCode ?? "", country: dto.address.country },
    openingHours: dto.openingHours,
    coverPhoto: { src: dto.coverPhotoUrl ?? undefined, alt: dto.storeName },
    galleryPhotos: dto.galleryPhotoUrls.map((src, index) => ({ src, alt: `${dto.storeName} — photo ${index + 1}` })),
  };
}

/** The active shop's storefront (`/api/merchant/profile` → apps/api). */
export const merchantProfileRepository: MerchantProfileRepository = {
  async getProfile() {
    return toProfile(await merchantApi<MerchantProfileDto>("profile"));
  },

  async updateProfile(patch) {
    const body = {
      ...(patch.storeName !== undefined ? { storeName: patch.storeName } : {}),
      ...("slogan" in patch ? { slogan: patch.slogan?.trim() ? patch.slogan.trim() : null } : {}),
      ...(patch.address ? { address: { city: patch.address.city, postalCode: patch.address.postalCode } } : {}),
      ...(patch.openingHours ? { openingHours: patch.openingHours } : {}),
      ...(patch.coverPhoto ? { coverPhotoUrl: patch.coverPhoto.src ?? null } : {}),
      ...(patch.galleryPhotos ? { galleryPhotoUrls: patch.galleryPhotos.flatMap((photo) => (photo.src ? [photo.src] : [])) } : {}),
    };
    return toProfile(await merchantApi<MerchantProfileDto>("profile", { method: "PATCH", body }));
  },
};
