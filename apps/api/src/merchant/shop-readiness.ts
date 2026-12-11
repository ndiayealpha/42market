import { Injectable } from "@nestjs/common";
import { openingHoursSchema, SHOP_READINESS_MIN_PRODUCTS, type ShopReadinessDto, type ShopReadinessItemDto } from "@42markets/contracts";
import type { ShopStatus } from "@42markets/db";

import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";

/** What the checklist is computed from — read by `ShopReadinessService.facts`. */
export interface ShopReadinessFacts {
  status: ShopStatus;
  hasLocation: boolean;
  /** Days with opening hours. */
  openDays: number;
  phone: string | null;
  /** Active products with stock. */
  productsInStock: number;
  /** Owners and managers with an active account and a verified e-mail: the people new-order e-mails reach. */
  reachableManagers: number;
  /** Of those, how many get browser notifications on at least one device. */
  managersWithPush: number;
  cardPaymentsEnabled: boolean;
  alertTestedAt: Date | null;
  openedAt: Date | null;
  ordersPausedAt: Date | null;
}

function item(key: ShopReadinessItemDto["key"], label: string, done: boolean, required: boolean, detail: string): ShopReadinessItemDto {
  return { key, label, done, required, detail };
}

/**
 * "Prête à recevoir des commandes": the required items gate "Ouvrir ma
 * boutique"; card payments, notifications and the test alert are only
 * recommended (without card payments, customers pay on site).
 */
export function buildReadiness(facts: ShopReadinessFacts): ShopReadinessDto {
  const products = facts.productsInStock;
  const items = [
    item(
      "approved",
      "Dossier validé par 42 Markets",
      facts.status === "ACTIVE",
      true,
      facts.status === "ACTIVE" ? "Votre Kbis a été vérifié." : facts.status === "PENDING" ? "Notre équipe vérifie votre dossier." : "Votre boutique est suspendue : contactez-nous."
    ),
    item("location", "Adresse placée sur la carte", facts.hasLocation, true, facts.hasLocation ? "Les clients vous trouvent sur la carte." : "Placée par notre équipe à la validation du dossier."),
    item(
      "opening-hours",
      "Horaires d'ouverture renseignés",
      facts.openDays > 0,
      true,
      facts.openDays > 0 ? `Ouvert ${facts.openDays} jour${facts.openDays > 1 ? "s" : ""} par semaine.` : "Les créneaux de retrait en dépendent."
    ),
    item("phone", "Téléphone de la boutique", Boolean(facts.phone?.trim()), true, facts.phone?.trim() ? facts.phone.trim() : "Affiché aux clients pour vous joindre."),
    item(
      "products",
      `Au moins ${SHOP_READINESS_MIN_PRODUCTS} produits en stock`,
      products >= SHOP_READINESS_MIN_PRODUCTS,
      true,
      `${products} produit${products > 1 ? "s" : ""} actif${products > 1 ? "s" : ""} avec du stock.`
    ),
    item(
      "reachable-manager",
      "Un responsable joignable par e-mail",
      facts.reachableManagers > 0,
      true,
      facts.reachableManagers > 0 ? "Les nouvelles commandes lui sont envoyées par e-mail." : "Le propriétaire ou un gérant doit confirmer son adresse e-mail."
    ),
    item(
      "card-payments",
      "Paiement par carte activé",
      facts.cardPaymentsEnabled,
      false,
      facts.cardPaymentsEnabled ? "Les clients peuvent payer en ligne." : "Facultatif : sans lui, les clients paient sur place au retrait."
    ),
    item(
      "push",
      "Notifications activées sur un appareil",
      facts.managersWithPush > 0,
      false,
      facts.managersWithPush > 0 ? "Un responsable reçoit les nouvelles commandes en notification." : "Recommandé : une commande non acceptée à temps est annulée."
    ),
    item(
      "alert-test",
      "Alerte test reçue",
      facts.alertTestedAt !== null,
      false,
      facts.alertTestedAt ? "Les alertes de nouvelles commandes vous parviennent." : "Recommandé : vérifiez que le téléphone de la boutique sonne."
    ),
  ];
  return {
    items,
    canOpen: items.every((entry) => !entry.required || entry.done),
    isOnline: facts.status === "ACTIVE" && facts.openedAt !== null,
    openedAtIso: facts.openedAt?.toISOString() ?? null,
    ordersPausedAtIso: facts.ordersPausedAt?.toISOString() ?? null,
  };
}

/** Readiness checklist, "Ouvrir ma boutique" and "Mettre en pause / reprendre". */
@Injectable()
export class ShopReadinessService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  async facts(shopId: string): Promise<ShopReadinessFacts> {
    const managers = { shopId, role: { in: ["OWNER" as const, "MANAGER" as const] }, user: { isActive: true, deletedAt: null, emailVerified: true } };
    const [shop, located, productsInStock, reachableManagers, managersWithPush] = await Promise.all([
      this.db.shop.findUnique({ where: { id: shopId } }),
      this.db.$queryRaw<Array<{ id: string }>>`SELECT id FROM shops WHERE id = ${shopId} AND location IS NOT NULL`,
      this.db.product.count({ where: { shopId, isActive: true, stockQuantity: { gt: 0 } } }),
      this.db.shopMember.count({ where: managers }),
      this.db.shopMember.count({ where: { ...managers, user: { ...managers.user, webPushEnabled: true, pushSubscriptions: { some: {} } } } }),
    ]);
    if (!shop) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");
    const hours = openingHoursSchema.safeParse(shop.openingHours);
    return {
      status: shop.status,
      hasLocation: located.length > 0,
      openDays: hours.success ? Object.values(hours.data).filter(Boolean).length : 0,
      phone: shop.phone,
      productsInStock,
      reachableManagers,
      managersWithPush,
      cardPaymentsEnabled: shop.stripeAccountStatus === "ENABLED",
      alertTestedAt: shop.alertTestedAt,
      openedAt: shop.openedAt,
      ordersPausedAt: shop.ordersPausedAt,
    };
  }

  async readiness(shopId: string): Promise<ShopReadinessDto> {
    return buildReadiness(await this.facts(shopId));
  }

  /** Puts the shop online — refused (409 SHOP_NOT_READY) while a required item is missing. Opening twice changes nothing. */
  async open(shopId: string): Promise<ShopReadinessDto> {
    const readiness = await this.readiness(shopId);
    if (readiness.isOnline) return readiness;
    if (!readiness.canOpen) {
      const missing = readiness.items.filter((entry) => entry.required && !entry.done).map((entry) => entry.label.toLowerCase());
      throw AppError.conflict("SHOP_NOT_READY", `Votre boutique n'est pas encore prête : ${missing.join(", ")}.`);
    }
    await this.db.shop.updateMany({ where: { id: shopId, status: "ACTIVE", openedAt: null }, data: { openedAt: new Date() } });
    return this.readiness(shopId);
  }

  /** Stops (or resumes) new orders. Orders already placed are not touched. */
  async setPaused(shopId: string, paused: boolean): Promise<ShopReadinessDto> {
    const shop = await this.db.shop.findUnique({ where: { id: shopId }, select: { openedAt: true } });
    if (!shop?.openedAt) throw AppError.conflict("SHOP_NOT_OPEN", "Ouvrez d'abord votre boutique.");
    await this.db.shop.updateMany({
      where: { id: shopId, ordersPausedAt: paused ? null : { not: null } },
      data: { ordersPausedAt: paused ? new Date() : null },
    });
    return this.readiness(shopId);
  }
}
