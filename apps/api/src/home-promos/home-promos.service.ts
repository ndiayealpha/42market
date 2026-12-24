import { Injectable } from "@nestjs/common";
import {
  type AdminHomePromo,
  type AdminHomePromosResponse,
  HOME_PROMO_TEMPLATE_DEFINITIONS,
  hasPlaceholderPromoTitle,
  type HomePromoContent,
  homePromoContentSchema,
  type HomePromoProductOption,
  type HomePromoSettings,
  type HomePromoShopOption,
  type HomePromosResponse,
  type HomePromoTarget,
  type HomePromoTargetSearchQuery,
  type HomePromoTemplate,
  type HomePromoVisibility,
  normalizeHomePromoContent,
  type UpdateHomePromoRequest,
} from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { effectivePrice } from "../catalog/product-rules.js";
import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { LISTED_SHOP } from "../shops/shop-visibility.js";

const SETTINGS_ID = "home";

interface PromoRow {
  id: string;
  template: HomePromoTemplate;
  status: "DRAFT" | "PUBLISHED";
  isActive: boolean;
  position: number;
  startsAt: Date | null;
  endsAt: Date | null;
  content: unknown;
  updatedAt: Date;
}

/** What a block's target resolves to today. */
export interface ResolvedTarget {
  shopName: string;
  productName: string | null;
  href: string;
  /** Visible to customers: the shop is listed (and the product active). */
  available: boolean;
}

const targetKey = (target: HomePromoTarget) => (target.type === "SHOP" ? `SHOP:${target.shopId}` : `PRODUCT:${target.productId}`);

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
  constructor(private readonly prisma: PrismaService) {}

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

  /** The home page: only published, active, in-period promos, in order — none when the section is off. */
  async publicView(now = new Date()): Promise<HomePromosResponse> {
    const settings = await this.settings();
    if (!settings.enabled) return { settings, promos: [] };
    const rows = await this.db.homePromo.findMany({
      where: {
        status: "PUBLISHED",
        isActive: true,
        AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
      },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
    // A block still titled with the editor's placeholder ("Votre titre") is a
    // draft left on by mistake: never shown, whatever its stored status.
    const contents = rows
      .map((row) => ({ row, content: readContent(row.template, row.content) }))
      .filter(({ row, content }) => !hasPlaceholderPromoTitle(row.template, content));
    const targets = await this.resolveTargets(contents.map(({ content }) => content.target));
    // A block whose shop/product isn't visible (closed, withdrawn, deleted) is
    // hidden rather than sending visitors to a dead page; its link always
    // follows the target's current slug.
    return {
      settings,
      promos: contents.flatMap(({ row, content }) => {
        if (!content.target) return [{ id: row.id, template: row.template, content }];
        const target = targets.get(targetKey(content.target));
        return target?.available ? [{ id: row.id, template: row.template, content: { ...content, href: target.href } }] : [];
      }),
    };
  }

  async adminView(now = new Date()): Promise<AdminHomePromosResponse> {
    const [settings, rows] = await Promise.all([this.settings(), this.db.homePromo.findMany({ orderBy: [{ position: "asc" }, { createdAt: "asc" }] })]);
    const targets = await this.resolveTargets(rows.map((row) => readContent(row.template, row.content).target));
    return { settings, promos: rows.map((row) => this.toAdmin(row, now, targets)) };
  }

  /** Shops a block can link to: the ones customers can see. */
  async searchShops(query: HomePromoTargetSearchQuery): Promise<HomePromoShopOption[]> {
    const rows = await this.db.shop.findMany({
      where: { ...LISTED_SHOP, ...(query.q ? { name: { contains: query.q, mode: "insensitive" } } : {}) },
      orderBy: { name: "asc" },
      take: 20,
      select: { id: true, name: true, slug: true, city: true, imageUrl: true },
    });
    return rows;
  }

  /** Products a block can link to: active ones of visible shops, optionally of one shop. */
  async searchProducts(query: HomePromoTargetSearchQuery): Promise<HomePromoProductOption[]> {
    const rows = await this.db.product.findMany({
      where: {
        isActive: true,
        shop: LISTED_SHOP,
        ...(query.shopId ? { shopId: query.shopId } : {}),
        ...(query.q ? { name: { contains: query.q, mode: "insensitive" } } : {}),
      },
      orderBy: [{ name: "asc" }],
      take: 30,
      select: {
        id: true,
        name: true,
        packagingLabel: true,
        price: true,
        compareAtPrice: true,
        promoStartsAt: true,
        promoEndsAt: true,
        imageUrl: true,
        shop: { select: { id: true, name: true } },
      },
    });
    const now = new Date();
    // The price a customer pays today, not the stored promotional one once its window is over.
    return rows.map(({ shop, compareAtPrice, promoStartsAt, promoEndsAt, ...product }) => ({
      ...product,
      price: effectivePrice({ price: product.price, compareAtPrice, promoStartsAt, promoEndsAt }, now),
      shopId: shop.id,
      shopName: shop.name,
    }));
  }

  async updateSettings(input: HomePromoSettings): Promise<HomePromoSettings> {
    await this.db.homePromoSettings.upsert({ where: { id: SETTINGS_ID }, create: { id: SETTINGS_ID, ...input }, update: input });
    return this.settings();
  }

  /** A new draft at the end of the rail, filled with the template's defaults. */
  async create(template: HomePromoTemplate): Promise<AdminHomePromo> {
    const row = await this.db.homePromo.create({
      data: { id: createId(), template, status: "DRAFT", position: await this.nextPosition(), content: HOME_PROMO_TEMPLATE_DEFINITIONS[template].defaults },
    });
    return this.toAdminResolved(row);
  }

  async update(id: string, input: UpdateHomePromoRequest): Promise<AdminHomePromo> {
    const existing = await this.find(id);
    const startsAt = input.startsAtIso === undefined ? existing.startsAt : input.startsAtIso ? new Date(input.startsAtIso) : null;
    const endsAt = input.endsAtIso === undefined ? existing.endsAt : input.endsAtIso ? new Date(input.endsAtIso) : null;
    // Checked again on the merged period: one side may come from the stored row.
    if (startsAt && endsAt && endsAt <= startsAt) {
      throw AppError.badRequest("INVALID_PERIOD", "La fin de publication doit être après le début.", [{ field: "endsAtIso", message: "Doit être après le début." }]);
    }

    let content = input.content ? normalizeHomePromoContent(existing.template, input.content) : undefined;
    if (content?.target) {
      // The target must exist; its current page becomes the stored link.
      const target = (await this.resolveTargets([content.target])).get(targetKey(content.target));
      if (!target) {
        throw AppError.badRequest("TARGET_NOT_FOUND", "L'épicerie ou le produit choisi n'existe plus.", [{ field: "target", message: "Choisissez une autre destination." }]);
      }
      content = { ...content, href: target.href };
    }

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
        ...(input.status ? { status: input.status } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        startsAt,
        endsAt,
      },
    });
    return this.toAdminResolved(row);
  }

  /** A copy right after the original, as a draft (never published by surprise). */
  async duplicate(id: string): Promise<AdminHomePromo> {
    const source = await this.find(id);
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
        },
      });
    });
    return this.toAdminResolved(row);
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
    const row = await this.db.homePromo.findUnique({ where: { id } });
    if (!row) throw AppError.notFound("PROMO_NOT_FOUND", "Bloc introuvable.");
    return row;
  }

  private async nextPosition(): Promise<number> {
    const last = await this.db.homePromo.aggregate({ _max: { position: true } });
    return (last._max.position ?? -1) + 1;
  }

  /**
   * Looks every target up in one query per kind. Missing from the map = the
   * shop/product no longer exists.
   */
  private async resolveTargets(targets: Array<HomePromoTarget | null>): Promise<Map<string, ResolvedTarget>> {
    const shopIds = [...new Set(targets.flatMap((target) => (target?.type === "SHOP" ? [target.shopId] : [])))];
    const productIds = [...new Set(targets.flatMap((target) => (target?.type === "PRODUCT" ? [target.productId] : [])))];
    const shopSelect = { id: true, name: true, slug: true, status: true, openedAt: true } as const;
    const [shops, products] = await Promise.all([
      shopIds.length ? this.db.shop.findMany({ where: { id: { in: shopIds } }, select: shopSelect }) : [],
      productIds.length ? this.db.product.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true, slug: true, isActive: true, shop: { select: shopSelect } } }) : [],
    ]);
    const listed = (shop: { status: string; openedAt: Date | null }) => shop.status === LISTED_SHOP.status && shop.openedAt !== null;

    const resolved = new Map<string, ResolvedTarget>();
    for (const shop of shops) {
      resolved.set(`SHOP:${shop.id}`, { shopName: shop.name, productName: null, href: `/main/epiceries/${shop.slug}`, available: listed(shop) });
    }
    for (const product of products) {
      resolved.set(`PRODUCT:${product.id}`, {
        shopName: product.shop.name,
        productName: product.name,
        href: `/main/epiceries/${product.shop.slug}/produits/${product.slug}`,
        available: listed(product.shop) && product.isActive,
      });
    }
    return resolved;
  }

  private async toAdminResolved(row: PromoRow): Promise<AdminHomePromo> {
    return this.toAdmin(row, new Date(), await this.resolveTargets([readContent(row.template, row.content).target]));
  }

  private toAdmin(row: PromoRow, now: Date, targets: Map<string, ResolvedTarget>): AdminHomePromo {
    const content = readContent(row.template, row.content);
    const target = content.target ? (targets.get(targetKey(content.target)) ?? null) : null;
    // A deleted target can't be shown either.
    const targetAvailable = !content.target || (target?.available ?? false);
    return {
      id: row.id,
      template: row.template,
      status: row.status,
      isActive: row.isActive,
      position: row.position,
      startsAtIso: row.startsAt?.toISOString() ?? null,
      endsAtIso: row.endsAt?.toISOString() ?? null,
      visibility: promoVisibility(row, now, targetAvailable),
      content,
      targetInfo: target,
      updatedAtIso: row.updatedAt.toISOString(),
    };
  }
}
