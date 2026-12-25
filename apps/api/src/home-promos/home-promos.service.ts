import { Injectable } from "@nestjs/common";
import {
  type AdminHomePromo,
  type AdminHomePromosResponse,
  HOME_PROMO_TEMPLATE_DEFINITIONS,
  hasPlaceholderPromoTitle,
  type HomePromoContent,
  homePromoContentSchema,
  type HomePromoProductOption,
  type HomePromoProductSearchQuery,
  type HomePromoSettings,
  type HomePromoShopOption,
  type HomePromoShopSearchQuery,
  type HomePromosQuery,
  type HomePromosResponse,
  type HomePromoTargeting,
  type HomePromoTemplate,
  type HomePromoVisibility,
  normalizeHomePromoContent,
  type UpdateHomePromoRequest,
} from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { LISTED_SHOP } from "../shops/shop-visibility.js";
import { ZonesService } from "../zones/zones.service.js";
import {
  productHref,
  productOption,
  PRODUCT_FIELDS,
  PROMO_TARGET_INCLUDE,
  type PromoTargetRow,
  rowTargeting,
  SHOP_FIELDS,
  selectPromosFor,
  shopHref,
  shopOption,
  targetHref,
  targetUnavailableReason,
  toPublicPromo,
  toTargetInfo,
} from "./promo-targets.js";

const SETTINGS_ID = "home";

type PromoRow = PromoTargetRow;

/** Where a promo stands for visitors at `now`. `targetAvailable` false = it would be live, but its shop/product isn't visible. */
export function promoVisibility(promo: Pick<PromoRow, "status" | "isActive" | "startsAt" | "endsAt">, now: Date, targetAvailable = true): HomePromoVisibility {
  if (promo.status === "DRAFT") return "DRAFT";
  if (!promo.isActive) return "INACTIVE";
  if (promo.endsAt && promo.endsAt <= now) return "EXPIRED";
  if (promo.startsAt && promo.startsAt > now) return "SCHEDULED";
  return targetAvailable ? "LIVE" : "UNAVAILABLE";
}

/**
 * Stored content is re-validated on read: a row edited by hand (or written
 * before a template changed) falls back to its template's defaults rather
 * than breaking the home page.
 */
function readContent(template: HomePromoTemplate, raw: unknown): HomePromoContent {
  const parsed = homePromoContentSchema.safeParse(raw);
  return normalizeHomePromoContent(template, parsed.success ? parsed.data : HOME_PROMO_TEMPLATE_DEFINITIONS[template].defaults);
}

@Injectable()
export class HomePromosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly zones: ZonesService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  async settings(): Promise<HomePromoSettings> {
    const row = await this.db.homePromoSettings.upsert({ where: { id: SETTINGS_ID }, create: { id: SETTINGS_ID }, update: {} });
    return {
      enabled: row.enabled,
      title: row.title,
      seeAllLabel: row.seeAllLabel,
      seeAllHref: row.seeAllHref,
      autoScroll: row.autoScroll,
      speedPxPerSecond: row.speedPxPerSecond,
      pauseOnHover: row.pauseOnHover,
    };
  }

  /**
   * The home page for one visitor: published, active, in-period promos — those
   * whose shop/product is visible and whose diffusion covers the visitor's zone
   * (found from `lat`/`lng`; none = national blocks only) — picked and ordered
   * by `selectPromosFor` (cap per shop, daily rotation, at most 10).
   * Nothing at all when the section is off.
   */
  async publicView(visitor: Partial<Pick<HomePromosQuery, "lat" | "lng">> = {}, now = new Date()): Promise<HomePromosResponse> {
    const settings = await this.settings();
    if (!settings.enabled) return { settings, promos: [] };
    const rows = await this.db.homePromo.findMany({
      where: {
        status: "PUBLISHED",
        isActive: true,
        AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
      },
      include: PROMO_TARGET_INCLUDE,
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
    // A block still titled with the editor's placeholder ("Votre titre") is a
    // draft left on by mistake: never shown, whatever its stored status.
    const candidates = rows
      .map((row) => ({ ...row, parsed: readContent(row.template, row.content) }))
      .filter(({ template, parsed }) => !hasPlaceholderPromoTitle(template, parsed));
    const zone = visitor.lat !== undefined && visitor.lng !== undefined ? await this.zones.findZoneForPoint(visitor.lat, visitor.lng) : null;
    // A block whose shop/product isn't visible (closed, withdrawn, no running promotion, out of stock)
    // is hidden rather than sending visitors to a dead page; its link follows the target's current slug.
    return { settings, promos: selectPromosFor(candidates, { zoneId: zone?.id ?? null }, now).map((row) => toPublicPromo(row, row.parsed, now)) };
  }

  async adminView(now = new Date()): Promise<AdminHomePromosResponse> {
    const [settings, rows] = await Promise.all([
      this.settings(),
      this.db.homePromo.findMany({ include: PROMO_TARGET_INCLUDE, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
    ]);
    return { settings, promos: rows.map((row) => this.toAdmin(row, now)) };
  }

  /** Shops a block can lead to: the ones customers can see. */
  async searchShops(query: HomePromoShopSearchQuery): Promise<HomePromoShopOption[]> {
    const rows = await this.db.shop.findMany({
      where: { ...LISTED_SHOP, ...(query.q ? { name: { contains: query.q, mode: "insensitive" } } : {}) },
      orderBy: { name: "asc" },
      take: 20,
      select: SHOP_FIELDS,
    });
    return rows.map(shopOption);
  }

  /** The active products of one visible shop, each with its promotion and whether a block can show it now. */
  async searchProducts(query: HomePromoProductSearchQuery): Promise<HomePromoProductOption[]> {
    const rows = await this.db.product.findMany({
      where: { shopId: query.shopId, isActive: true, shop: LISTED_SHOP, ...(query.q ? { name: { contains: query.q, mode: "insensitive" } } : {}) },
      orderBy: [{ name: "asc" }],
      take: 50,
      select: PRODUCT_FIELDS,
    });
    const now = new Date();
    return rows.map((row) => productOption(row, now));
  }

  async updateSettings(input: HomePromoSettings): Promise<HomePromoSettings> {
    await this.db.homePromoSettings.upsert({ where: { id: SETTINGS_ID }, create: { id: SETTINGS_ID, ...input }, update: input });
    return this.settings();
  }

  /** A new draft at the end of the rail, filled with the template's defaults — a free link shown to everyone until it is targeted. */
  async create(template: HomePromoTemplate): Promise<AdminHomePromo> {
    const row = await this.db.homePromo.create({
      data: { id: createId(), template, status: "DRAFT", position: await this.nextPosition(), content: HOME_PROMO_TEMPLATE_DEFINITIONS[template].defaults },
      include: PROMO_TARGET_INCLUDE,
    });
    return this.toAdmin(row, new Date());
  }

  async update(id: string, input: UpdateHomePromoRequest): Promise<AdminHomePromo> {
    const existing = await this.find(id);
    const startsAt = input.startsAtIso === undefined ? existing.startsAt : input.startsAtIso ? new Date(input.startsAtIso) : null;
    const endsAt = input.endsAtIso === undefined ? existing.endsAt : input.endsAtIso ? new Date(input.endsAtIso) : null;
    // Checked again on the merged period: one side may come from the stored row.
    if (startsAt && endsAt && endsAt <= startsAt) {
      throw AppError.badRequest("INVALID_PERIOD", "La fin de publication doit être après le début.", [{ field: "endsAtIso", message: "Doit être après le début." }]);
    }

    const targeting = input.targeting ? await this.resolveTargeting(input.targeting) : null;
    let content = input.content ? normalizeHomePromoContent(existing.template, input.content) : undefined;
    // A shop or product block's link is its target's current page, whatever was typed.
    const href = targeting ? targeting.href : targetHref(existing);
    if (href && (content || targeting)) content = { ...(content ?? readContent(existing.template, existing.content)), href };

    // A block that would show on the home page (published and active) can't keep the template's
    // placeholder title; switching it off or back to draft stays possible.
    const nextStatus = input.status ?? existing.status;
    const nextActive = input.isActive ?? existing.isActive;
    if (nextStatus === "PUBLISHED" && nextActive && hasPlaceholderPromoTitle(existing.template, content ?? readContent(existing.template, existing.content))) {
      throw AppError.badRequest("PLACEHOLDER_TITLE", "Remplacez le titre « Votre titre » avant de publier ce bloc.", [{ field: "title", message: "Titre à personnaliser." }]);
    }

    const row = await this.db.homePromo.update({
      where: { id },
      data: {
        ...(content ? { content } : {}),
        ...(targeting
          ? {
              kind: targeting.kind,
              shopId: targeting.shopId,
              productId: targeting.productId,
              scope: targeting.scope,
              zones: { deleteMany: {}, create: targeting.zoneIds.map((zoneId) => ({ zoneId })) },
            }
          : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        startsAt,
        endsAt,
      },
      include: PROMO_TARGET_INCLUDE,
    });
    return this.toAdmin(row, new Date());
  }

  /** A copy right after the original, as a draft (never published by surprise). */
  async duplicate(id: string): Promise<AdminHomePromo> {
    const source = await this.find(id);
    const targeting = await this.resolveTargeting(rowTargeting(source));
    const row = await this.db.$transaction(async (tx) => {
      await tx.homePromo.updateMany({ where: { position: { gt: source.position } }, data: { position: { increment: 1 } } });
      return tx.homePromo.create({
        data: {
          id: createId(),
          template: source.template,
          status: "DRAFT",
          isActive: source.isActive,
          position: source.position + 1,
          startsAt: source.startsAt,
          endsAt: source.endsAt,
          content: readContent(source.template, source.content),
          kind: targeting.kind,
          shopId: targeting.shopId,
          productId: targeting.productId,
          scope: targeting.scope,
          zones: { create: targeting.zoneIds.map((zoneId) => ({ zoneId })) },
        },
        include: PROMO_TARGET_INCLUDE,
      });
    });
    return this.toAdmin(row, new Date());
  }

  async remove(id: string): Promise<void> {
    await this.find(id);
    await this.db.homePromo.delete({ where: { id } });
  }

  /** `ids` must list every promo exactly once — the new order, first to last. */
  async reorder(ids: string[]): Promise<AdminHomePromosResponse> {
    const existing = await this.db.homePromo.findMany({ select: { id: true } });
    const known = new Set(existing.map((row) => row.id));
    if (new Set(ids).size !== ids.length || ids.length !== known.size || ids.some((id) => !known.has(id))) {
      throw AppError.conflict("ORDER_OUTDATED", "La liste a changé entre-temps : rechargez la page puis réessayez.");
    }
    await this.db.$transaction(ids.map((id, position) => this.db.homePromo.update({ where: { id }, data: { position } })));
    return this.adminView();
  }

  private async find(id: string): Promise<PromoRow> {
    const row = await this.db.homePromo.findUnique({ where: { id }, include: PROMO_TARGET_INCLUDE });
    if (!row) throw AppError.notFound("PROMO_NOT_FOUND", "Bloc introuvable.");
    return row;
  }

  private async nextPosition(): Promise<number> {
    const last = await this.db.homePromo.aggregate({ _max: { position: true } });
    return (last._max.position ?? -1) + 1;
  }

  /**
   * Checks the target and zones exist (and that a ZONES block has an active
   * one) and returns the columns to store, plus the target's page. The
   * product's own price is never touched: a block only reads it.
   */
  private async resolveTargeting({ target, delivery }: HomePromoTargeting) {
    let shopId: string | null = null;
    let productId: string | null = null;
    let href: string | null = null;
    if (target.kind === "SHOP") {
      const shop = await this.db.shop.findUnique({ where: { id: target.shopId }, select: { slug: true } });
      if (!shop) throw this.targetNotFound();
      shopId = target.shopId;
      href = shopHref(shop.slug);
    } else if (target.kind === "PRODUCT") {
      const product = await this.db.product.findUnique({ where: { id: target.productId }, select: { slug: true, shop: { select: { slug: true } } } });
      if (!product) throw this.targetNotFound();
      productId = target.productId;
      href = productHref(product.shop.slug, product.slug);
    }

    const zoneIds = delivery.scope === "ZONES" ? [...new Set(delivery.zoneIds)] : [];
    if (delivery.scope === "ZONES") {
      const found = await this.db.zone.findMany({ where: { id: { in: zoneIds } }, select: { isActive: true } });
      if (found.length !== zoneIds.length) {
        throw AppError.badRequest("ZONE_NOT_FOUND", "Une des zones choisies n'existe plus.", [{ field: "delivery", message: "Choisissez d'autres zones." }]);
      }
      if (!found.some((zone) => zone.isActive)) {
        throw AppError.badRequest("NO_ACTIVE_ZONE", "Aucune des zones choisies n'est active : le bloc ne serait montré à personne.", [{ field: "delivery", message: "Choisissez une zone active." }]);
      }
    }
    return { kind: target.kind, shopId, productId, scope: delivery.scope, zoneIds, href };
  }

  private targetNotFound(): AppError {
    return AppError.badRequest("TARGET_NOT_FOUND", "L'épicerie ou le produit choisi n'existe plus.", [{ field: "target", message: "Choisissez une autre destination." }]);
  }

  private toAdmin(row: PromoRow, now: Date): AdminHomePromo {
    const targetInfo = toTargetInfo(row, now);
    return {
      id: row.id,
      template: row.template,
      status: row.status,
      isActive: row.isActive,
      position: row.position,
      startsAtIso: row.startsAt?.toISOString() ?? null,
      endsAtIso: row.endsAt?.toISOString() ?? null,
      visibility: promoVisibility(row, now, targetUnavailableReason(row, now) === null),
      content: readContent(row.template, row.content),
      kind: row.kind,
      scope: row.scope,
      zones: row.zones.map(({ zone }) => zone),
      targetInfo,
      updatedAtIso: row.updatedAt.toISOString(),
    };
  }
}
