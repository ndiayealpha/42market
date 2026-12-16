import { Injectable } from "@nestjs/common";
import { type MerchantProfileDto, type MyShopDto, openingHoursSchema, type OpeningHoursDto, type UpdateMerchantProfileRequest } from "@42markets/contracts";

import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { toShopServices } from "../shops/shop-services.js";
import type { ShopAccess } from "./shop-access.js";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
/** Default open days when a shop sets its hours for the first time. */
const DEFAULT_OPEN_DAYS: ReadonlyArray<(typeof WEEKDAYS)[number]> = ["mon", "tue", "wed", "thu", "fri", "sat"];

/** The profile screen edits one daily window; the shop keeps a per-weekday table. */
export function firstDailyWindow(hours: OpeningHoursDto): { opensAt: string; closesAt: string } | null {
  for (const day of WEEKDAYS) {
    const window = hours[day];
    if (window) return { opensAt: window.open, closesAt: window.close };
  }
  return null;
}

/** Applies one window to the days the shop is already open (or Mon–Sat when it has no hours yet) — never silently opens a closed day. */
export function applyDailyWindow(hours: OpeningHoursDto, window: { opensAt: string; closesAt: string }): OpeningHoursDto {
  const openDays = WEEKDAYS.filter((day) => hours[day]);
  const days = openDays.length > 0 ? openDays : DEFAULT_OPEN_DAYS;
  const next: OpeningHoursDto = {};
  for (const day of days) next[day] = { open: window.opensAt, close: window.closesAt };
  return next;
}

/** Mon→Sun key order, closed days dropped — a stable JSON shape whatever order the client sent. */
export function orderedWeek(hours: OpeningHoursDto): OpeningHoursDto {
  const next: OpeningHoursDto = {};
  for (const day of WEEKDAYS) {
    const window = hours[day];
    if (window) next[day] = { open: window.open, close: window.close };
  }
  return next;
}

@Injectable()
export class MerchantProfileService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  /** Every shop the user belongs to — the only list the "Espace épicier" switcher may offer. */
  async listMyShops(userId: string): Promise<MyShopDto[]> {
    const memberships = await this.db.shopMember.findMany({
      where: { userId },
      include: { shop: { select: { id: true, slug: true, name: true, status: true, imageUrl: true } } },
      orderBy: { createdAt: "asc" },
    });
    // Live shops first: the back-office opens on a shop customers can order from.
    const statusRank = { ACTIVE: 0, PENDING: 1, SUSPENDED: 2 } as const;
    return memberships
      .map((membership) => ({ ...membership.shop, role: membership.role }))
      .sort((a, b) => statusRank[a.status] - statusRank[b.status] || a.name.localeCompare(b.name, "fr"));
  }

  async get(access: ShopAccess): Promise<MerchantProfileDto> {
    const [shop, user] = await Promise.all([
      this.db.shop.findUniqueOrThrow({ where: { id: access.shopId } }),
      this.db.user.findUniqueOrThrow({ where: { id: access.userId }, select: { firstName: true } }),
    ]);
    const hours = openingHoursSchema.safeParse(shop.openingHours);
    return {
      shopId: shop.id,
      shopSlug: shop.slug,
      status: shop.status,
      role: access.role,
      ownerFirstName: user.firstName,
      storeName: shop.name,
      slogan: shop.description || null,
      address: { street: shop.street, city: shop.city, postalCode: shop.postalCode, country: "France" },
      neighborhood: shop.neighborhood,
      phone: shop.phone,
      openingHours: hours.success ? firstDailyWindow(hours.data) : null,
      weeklyHours: hours.success ? orderedWeek(hours.data) : {},
      coverPhotoUrl: shop.imageUrl,
      galleryPhotoUrls: shop.galleryImageUrls,
      services: toShopServices(shop.services),
    };
  }

  async update(access: ShopAccess, patch: UpdateMerchantProfileRequest): Promise<MerchantProfileDto> {
    const shop = await this.db.shop.findUnique({ where: { id: access.shopId }, select: { openingHours: true } });
    if (!shop) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");
    const hours = openingHoursSchema.safeParse(shop.openingHours);

    await this.db.shop.update({
      where: { id: access.shopId },
      data: {
        ...(patch.storeName !== undefined ? { name: patch.storeName } : {}),
        ...(patch.slogan !== undefined ? { description: patch.slogan ?? "" } : {}),
        ...(patch.address
          ? {
              city: patch.address.city,
              postalCode: patch.address.postalCode,
              ...(patch.address.street !== undefined ? { street: patch.address.street } : {}),
            }
          : {}),
        ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
        // The full table wins over the legacy single window when both are sent.
        ...(patch.weeklyHours
          ? { openingHours: orderedWeek(patch.weeklyHours) }
          : patch.openingHours
            ? { openingHours: applyDailyWindow(hours.success ? hours.data : {}, patch.openingHours) }
            : {}),
        ...(patch.coverPhotoUrl !== undefined ? { imageUrl: patch.coverPhotoUrl } : {}),
        ...(patch.galleryPhotoUrls !== undefined ? { galleryImageUrls: patch.galleryPhotoUrls } : {}),
        ...(patch.services !== undefined ? { services: toShopServices(patch.services) } : {}),
      },
    });
    return this.get(access);
  }
}
