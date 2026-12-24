import type {
  AddressUpdateOutcome,
  MerchantProfileDto,
  UpdateMerchantProfileResponse,
} from "@42markets/contracts";

import type { MerchantStoreProfile } from "@/src/domain/merchant-profile";
import { merchantApi } from "@/src/lib/backend/merchant-api";

export interface MerchantProfileRepository {
  getProfile(): Promise<MerchantStoreProfile>;
  /** The saved profile, and what the API did with the address (applied, sent for review…). */
  updateProfile(
    patch: Partial<MerchantStoreProfile>,
  ): Promise<{
    profile: MerchantStoreProfile;
    addressUpdate: AddressUpdateOutcome;
  }>;
}

function toProfile(dto: MerchantProfileDto): MerchantStoreProfile {
  return {
    ownerFirstName: dto.ownerFirstName,
    storeName: dto.storeName,
    slogan: dto.slogan ?? undefined,
    phone: dto.phone ?? "",
    address: {
      street: dto.address.street ?? "",
      city: dto.address.city,
      postalCode: dto.address.postalCode ?? "",
      country: dto.address.country,
    },
    neighborhood: dto.neighborhood ?? undefined,
    openingHours: dto.openingHours,
    weeklyHours: dto.weeklyHours,
    status: dto.status,
    coverPhoto: { src: dto.coverPhotoUrl ?? undefined, alt: dto.storeName },
    galleryPhotos: dto.galleryPhotoUrls.map((src, index) => ({
      src,
      alt: `${dto.storeName} — photo ${index + 1}`,
    })),
    services: dto.services,
    pendingAddressChange: dto.pendingAddressChange
      ? {
          ...dto.pendingAddressChange,
          street: dto.pendingAddressChange.street ?? "",
        }
      : null,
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
      ...("slogan" in patch
        ? { slogan: patch.slogan?.trim() ? patch.slogan.trim() : null }
        : {}),
      ...(patch.address
        ? {
            address: {
              city: patch.address.city,
              postalCode: patch.address.postalCode,
              street: patch.address.street.trim() || null,
            },
          }
        : {}),
      ...("phone" in patch
        ? { phone: patch.phone?.trim() ? patch.phone.trim() : null }
        : {}),
      // The weekly table is the source of truth; the legacy single window only when no table is sent.
      ...(patch.weeklyHours
        ? { weeklyHours: patch.weeklyHours }
        : patch.openingHours
          ? { openingHours: patch.openingHours }
          : {}),
      ...(patch.coverPhoto
        ? { coverPhotoUrl: patch.coverPhoto.src ?? null }
        : {}),
      ...(patch.galleryPhotos
        ? {
            galleryPhotoUrls: patch.galleryPhotos.flatMap((photo) =>
              photo.src ? [photo.src] : [],
            ),
          }
        : {}),
      ...(patch.services ? { services: patch.services } : {}),
    };
    const saved = await merchantApi<UpdateMerchantProfileResponse>("profile", {
      method: "PATCH",
      body,
    });
    return { profile: toProfile(saved), addressUpdate: saved.addressUpdate };
  },
};
