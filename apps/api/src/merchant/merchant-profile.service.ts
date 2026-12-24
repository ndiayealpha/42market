import { Injectable, Logger } from "@nestjs/common";
import {
  type AddressUpdateOutcome,
  type MerchantProfileDto,
  type MyShopDto,
  openingHoursSchema,
  type OpeningHoursDto,
  type UpdateMerchantProfileRequest,
  type UpdateMerchantProfileResponse,
} from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { GeocodingService } from "../admin/geocoding.service.js";
import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { setShopLocation } from "../shops/shop-location.js";
import { toShopServices } from "../shops/shop-services.js";
import { planAddressUpdate } from "./address-change.js";
import type { ShopAccess } from "./shop-access.js";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
/** Default open days when a shop sets its hours for the first time. */
const DEFAULT_OPEN_DAYS: ReadonlyArray<(typeof WEEKDAYS)[number]> = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
];

/** The profile screen edits one daily window; the shop keeps a per-weekday table. */
export function firstDailyWindow(
  hours: OpeningHoursDto,
): { opensAt: string; closesAt: string } | null {
  for (const day of WEEKDAYS) {
    const window = hours[day];
    if (window) return { opensAt: window.open, closesAt: window.close };
  }
  return null;
}

/** Applies one window to the days the shop is already open (or Mon–Sat when it has no hours yet) — never silently opens a closed day. */
export function applyDailyWindow(
  hours: OpeningHoursDto,
  window: { opensAt: string; closesAt: string },
): OpeningHoursDto {
  const openDays = WEEKDAYS.filter((day) => hours[day]);
  const days = openDays.length > 0 ? openDays : DEFAULT_OPEN_DAYS;
  const next: OpeningHoursDto = {};
  for (const day of days)
    next[day] = { open: window.opensAt, close: window.closesAt };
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
  private readonly logger = new Logger(MerchantProfileService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly geocoding: GeocodingService,
  ) {}

  private get db() {
    return this.prisma.client;
  }

  /** Every shop the user belongs to — the only list the "Espace épicier" switcher may offer. */
  async listMyShops(userId: string): Promise<MyShopDto[]> {
    const memberships = await this.db.shopMember.findMany({
      where: { userId },
      include: {
        shop: {
          select: {
            id: true,
            slug: true,
            name: true,
            status: true,
            imageUrl: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });
    // Live shops first: the back-office opens on a shop customers can order from.
    const statusRank = { ACTIVE: 0, PENDING: 1, SUSPENDED: 2 } as const;
    return memberships
      .map((membership) => ({ ...membership.shop, role: membership.role }))
      .sort(
        (a, b) =>
          statusRank[a.status] - statusRank[b.status] ||
          a.name.localeCompare(b.name, "fr"),
      );
  }

  async get(access: ShopAccess): Promise<MerchantProfileDto> {
    const [shop, user, pendingAddressChange] = await Promise.all([
      this.db.shop.findUniqueOrThrow({ where: { id: access.shopId } }),
      this.db.user.findUniqueOrThrow({
        where: { id: access.userId },
        select: { firstName: true },
      }),
      this.db.shopAddressChangeRequest.findFirst({
        where: { shopId: access.shopId, status: "PENDING" },
        orderBy: { createdAt: "desc" },
      }),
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
      address: {
        street: shop.street,
        city: shop.city,
        postalCode: shop.postalCode,
        country: "France",
      },
      neighborhood: shop.neighborhood,
      phone: shop.phone,
      openingHours: hours.success ? firstDailyWindow(hours.data) : null,
      weeklyHours: hours.success ? orderedWeek(hours.data) : {},
      coverPhotoUrl: shop.imageUrl,
      galleryPhotoUrls: shop.galleryImageUrls,
      services: toShopServices(shop.services),
      pendingAddressChange: pendingAddressChange
        ? {
            street: pendingAddressChange.street,
            postalCode: pendingAddressChange.postalCode,
            city: pendingAddressChange.city,
            requestedAtIso: pendingAddressChange.createdAt.toISOString(),
          }
        : null,
    };
  }

  /**
   * Saves the Profil form. The address follows its own rule (see
   * `planAddressUpdate`): same postal code → applied and re-geocoded (the map
   * keeps its former position when the address can't be placed — the rest of
   * the form is saved all the same); another postal code → a request for the
   * platform team, the current address staying until approved.
   */
  async update(
    access: ShopAccess,
    patch: UpdateMerchantProfileRequest,
  ): Promise<UpdateMerchantProfileResponse> {
    const shop = await this.db.shop.findUnique({
      where: { id: access.shopId },
      select: {
        openingHours: true,
        status: true,
        street: true,
        postalCode: true,
        city: true,
      },
    });
    if (!shop)
      throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");
    const hours = openingHoursSchema.safeParse(shop.openingHours);

    const plan = planAddressUpdate(shop, patch.address, shop.status);
    // Network call outside the transaction; a not-yet-approved shop is placed at approval.
    // An unchanged address is placed again too: a map position that drifted
    // from it (older data, a manual fix gone wrong) is corrected by a plain
    // save; when it can't be placed, the current position simply stays.
    const geocodeTarget =
      shop.status === "PENDING"
        ? null
        : plan.kind === "apply"
          ? plan.address
          : plan.kind === "keep" && patch.address
            ? shop
            : null;
    const point = geocodeTarget
      ? await this.geocoding.geocode(geocodeTarget)
      : null;
    let addressUpdate: AddressUpdateOutcome = "unchanged";
    if (plan.kind === "review") addressUpdate = "pending-review";
    else if (plan.kind === "apply")
      addressUpdate =
        shop.status === "PENDING" ? "saved" : point ? "located" : "not-located";
    if (addressUpdate === "not-located")
      this.logger.warn(
        `Shop ${access.shopId}: new address could not be geocoded, map position kept.`,
      );

    await this.db.$transaction(async (tx) => {
      await tx.shop.update({
        where: { id: access.shopId },
        data: {
          ...(patch.storeName !== undefined ? { name: patch.storeName } : {}),
          ...(patch.slogan !== undefined
            ? { description: patch.slogan ?? "" }
            : {}),
          ...(plan.kind === "apply"
            ? {
                street: plan.address.street,
                postalCode: plan.address.postalCode,
                city: plan.address.city,
              }
            : {}),
          ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
          // The full table wins over the legacy single window when both are sent.
          ...(patch.weeklyHours
            ? { openingHours: orderedWeek(patch.weeklyHours) }
            : patch.openingHours
              ? {
                  openingHours: applyDailyWindow(
                    hours.success ? hours.data : {},
                    patch.openingHours,
                  ),
                }
              : {}),
          ...(patch.coverPhotoUrl !== undefined
            ? { imageUrl: patch.coverPhotoUrl }
            : {}),
          ...(patch.galleryPhotoUrls !== undefined
            ? { galleryImageUrls: patch.galleryPhotoUrls }
            : {}),
          ...(patch.services !== undefined
            ? { services: toShopServices(patch.services) }
            : {}),
        },
      });
      if (point) await setShopLocation(tx, access.shopId, point);
      if (plan.kind === "review") {
        // One request waiting per shop: a newer one replaces it.
        await tx.shopAddressChangeRequest.updateMany({
          where: { shopId: access.shopId, status: "PENDING" },
          data: { status: "CANCELLED" },
        });
        await tx.shopAddressChangeRequest.create({
          data: {
            id: createId(),
            shopId: access.shopId,
            ...plan.address,
            postalCode: plan.address.postalCode ?? "",
            requestedById: access.userId,
          },
        });
      }
    });
    return { ...(await this.get(access)), addressUpdate };
  }
}
