import {
  type AdminCatalogFilter,
  type AdminCatalogPage,
  type AdminCatalogQuery,
  type AdminCatalogSheetsPage,
  type AdminCatalogSheetsQuery,
  type AdminFinancesDto,
  type AdminIntervention,
  type AdminListing,
  type AdminOrderDetail,
  type AdminOrderFilter,
  type AdminOrderRow,
  type AdminOrdersPage,
  type AdminOrdersQuery,
  type AdminOverviewDto,
  type AdminPlatformDto,
  type AdminShopFilter,
  type AdminShopRow,
  type AdminShopsPage,
  type AdminShopsQuery,
  type AdminTransactionFilter,
  type AdminTransactionsPage,
  type AdminTransactionsQuery,
  type AdminUserDetail,
  type AdminUserFilter,
  type AdminUserRow,
  type AdminUsersPage,
  type AdminUsersQuery,
  ADMIN_CATALOG_FILTERS,
  ADMIN_ORDER_FILTERS,
  ADMIN_SHOP_FILTERS,
  ADMIN_USER_FILTERS,
  nextCursorOf,
  type OrderIncident,
  type PlatformRules,
  type UpdateAdminShopServicesRequest,
  type UpdateAdminShopStatusRequest,
} from "@42markets/contracts";
import { Injectable, Logger } from "@nestjs/common";
import { Prisma } from "@42markets/db";

import { MailerService } from "../auth/mailer.service.js";
import { GoogleOAuthClient } from "../auth/oauth/google-oauth.client.js";
import { effectivePrice, isPromoRunning, runningPromoWhere, SHORT_DATED_DAYS } from "../catalog/product-rules.js";
import { AppError } from "../common/app-error.js";
import { PaymentGateway } from "../payments/payment-gateway.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { pushConfigFromEnv } from "../push/push-sender.js";
import { LISTED_SHOP } from "../shops/shop-visibility.js";
import { PlatformRulesService } from "../platform/platform-rules.service.js";
import { SiteAccessService } from "../platform/site-access.service.js";
import { toShopServices } from "../shops/shop-services.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const OVERVIEW_DAYS = 30;
const INCIDENT_WINDOW_DAYS = 7;

/** Orders that went wrong: card payment failed, refused or expired on the shop side, items missing at pickup. */
const INCIDENT_WHERE: Prisma.OrderWhereInput = {
  OR: [{ paymentStatus: "FAILED" }, { status: "CANCELLED", cancelledBy: { in: ["MERCHANT", "SYSTEM"] } }, { items: { some: { isAvailable: false } } }],
};

/** Incidents the team hasn't marked as handled yet: the badge, the overview queue and the "Incidents" tab. */
const OPEN_INCIDENT_WHERE: Prisma.OrderWhereInput = { AND: [INCIDENT_WHERE, { incidentResolvedAt: null }] };

const ORDER_FILTER_WHERE: Record<AdminOrderFilter, Prisma.OrderWhereInput> = {
  all: {},
  incidents: OPEN_INCIDENT_WHERE,
  resolved: { AND: [INCIDENT_WHERE, { incidentResolvedAt: { not: null } }] },
  "in-progress": { status: { in: ["AWAITING_PAYMENT", "PREPARING"] } },
  ready: { status: "READY" },
  completed: { status: "COMPLETED" },
  cancelled: { status: "CANCELLED" },
};

const SHOP_FILTER_WHERE: Record<AdminShopFilter, Prisma.ShopWhereInput> = {
  all: {},
  pending: { status: "PENDING" },
  active: { status: "ACTIVE" },
  suspended: { status: "SUSPENDED" },
};

const USER_FILTER_WHERE: Record<AdminUserFilter, Prisma.UserWhereInput> = {
  all: {},
  customers: { role: "CUSTOMER", shopMemberships: { none: {} } },
  merchants: { shopMemberships: { some: {} } },
  admins: { role: "ADMIN" },
  disabled: { isActive: false },
};

const TRANSACTION_STATUSES: Record<Exclude<AdminTransactionFilter, "all">, Array<"CAPTURED" | "AUTHORIZED" | "PENDING" | "FAILED" | "CANCELLED">> = {
  succeeded: ["CAPTURED"],
  pending: ["AUTHORIZED", "PENDING"],
  failed: ["FAILED"],
  cancelled: ["CANCELLED"],
};

const ORDER_ROW_INCLUDE = {
  shop: { select: { id: true, slug: true, name: true, city: true, phone: true } },
  user: { select: { id: true, firstName: true, lastName: true, email: true, phoneCountryCode: true, phoneNumber: true } },
  items: { select: { name: true, packagingLabel: true, quantity: true, unitPrice: true, isAvailable: true } },
} as const;
type OrderRowSource = Prisma.OrderGetPayload<{ include: typeof ORDER_ROW_INCLUDE }>;

const SHOP_ROW_INCLUDE = {
  application: { select: { id: true, status: true, siret: true, managerName: true, email: true } },
  members: { where: { role: "OWNER" as const }, take: 1, select: { user: { select: { firstName: true, lastName: true, email: true } } } },
  zone: { select: { id: true, slug: true, name: true } },
} as const;
type ShopRowSource = Prisma.ShopGetPayload<{ include: typeof SHOP_ROW_INCLUDE }>;

const round2 = (value: number) => Math.round(value * 100) / 100;
const fullName = (user: { firstName: string; lastName: string }) => `${user.firstName} ${user.lastName}`.trim();
const contains = (q: string) => ({ contains: q, mode: "insensitive" as const });

export function orderIncidentOf(order: Pick<OrderRowSource, "paymentStatus" | "status" | "cancelledBy"> & { items: Array<{ isAvailable: boolean }> }): OrderIncident | null {
  if (order.paymentStatus === "FAILED") return "PAYMENT_FAILED";
  if (order.status === "CANCELLED" && order.cancelledBy === "MERCHANT") return "REFUSED";
  if (order.status === "CANCELLED" && order.cancelledBy === "SYSTEM") return "EXPIRED";
  if (order.items.some((item) => !item.isAvailable)) return "ITEMS_UNAVAILABLE";
  return null;
}

const INCIDENT_TITLES: Record<OrderIncident, string> = {
  PAYMENT_FAILED: "Paiement par carte échoué",
  REFUSED: "Commande refusée par l'épicerie",
  EXPIRED: "Commande expirée",
  ITEMS_UNAVAILABLE: "Articles manquants au retrait",
};

/**
 * The platform team's supervision reads (and the two account switches:
 * shop suspension, user deactivation). Aggregates run in SQL; lists are
 * offset-paginated like the rest of the API (`cursor`/`limit`).
 */
@Injectable()
export class AdminPlatformService {
  private readonly logger = new Logger(AdminPlatformService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
    private readonly payments: PaymentGateway,
    private readonly google: GoogleOAuthClient,
    private readonly platformRules: PlatformRulesService,
    private readonly siteAccess: SiteAccessService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  // ── Overview ───────────────────────────────────────────────────────────────

  async overview(now = new Date()): Promise<AdminOverviewDto> {
    const since = new Date(now.getTime() - OVERVIEW_DAYS * DAY_MS);
    const previousSince = new Date(now.getTime() - 2 * OVERVIEW_DAYS * DAY_MS);
    const incidentsSince = new Date(now.getTime() - INCIDENT_WINDOW_DAYS * DAY_MS);

    const [volume, previousVolume, commission, listed, cities, pendingApplications, suspended, customerStats, newContactRequests, orderIncidents, queue, topShops] =
      await Promise.all([
        this.completedVolume(since, now),
        this.completedVolume(previousSince, since),
        this.commissionCents(since, now),
        this.db.shop.count({ where: LISTED_SHOP }),
        this.db.shop.groupBy({ by: ["city"], where: LISTED_SHOP, _count: { _all: true }, orderBy: { _count: { city: "desc" } }, take: 3 }),
        this.db.merchantApplication.count({ where: { status: "PENDING" } }),
        this.db.shop.count({ where: { status: "SUSPENDED" } }),
        this.customerStats(since),
        this.db.contactRequest.count({ where: { status: "NEW" } }),
        this.db.order.count({ where: { AND: [OPEN_INCIDENT_WHERE, { createdAt: { gte: incidentsSince } }] } }),
        this.interventionQueue(incidentsSince),
        this.topShops(since, now),
      ]);

    return {
      periodDays: OVERVIEW_DAYS,
      salesVolume: { amount: round2(volume.all), previousAmount: round2(previousVolume.all) },
      commission: { amount: commission / 100, percent: (await this.platformRules.get()).commissionPercent },
      shops: { listed, topCities: cities.map((row) => ({ city: row.city, count: row._count._all })), pendingApplications, suspended },
      customers: customerStats,
      interventions: { total: pendingApplications + newContactRequests + orderIncidents, pendingApplications, newContactRequests, orderIncidents, queue },
      topShops,
    };
  }

  /** Sidebar badge: the last 7 days' order incidents still to handle. */
  async recentIncidentCount(now = new Date()): Promise<number> {
    return this.db.order.count({ where: { AND: [OPEN_INCIDENT_WHERE, { createdAt: { gte: new Date(now.getTime() - INCIDENT_WINDOW_DAYS * DAY_MS) } }] } });
  }

  /** Completed orders' handed-over items, by payment method, completed within [from, to). */
  private async completedVolume(from: Date, to: Date): Promise<{ all: number; onsite: number }> {
    const [row] = await this.db.$queryRaw<Array<{ all: number | null; onsite: number | null }>>`
      SELECT
        COALESCE(SUM(oi.unit_price * oi.quantity), 0)::float8 AS "all",
        COALESCE(SUM(oi.unit_price * oi.quantity) FILTER (WHERE o.payment_method = 'ONSITE'), 0)::float8 AS onsite
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id AND oi.is_available
      WHERE o.status = 'COMPLETED'
        AND EXISTS (SELECT 1 FROM order_events e WHERE e.order_id = o.id AND e.type = 'COMPLETED' AND e.created_at >= ${from} AND e.created_at < ${to})`;
    return { all: row?.all ?? 0, onsite: row?.onsite ?? 0 };
  }

  private async commissionCents(from: Date, to: Date): Promise<number> {
    const [row] = await this.db.$queryRaw<Array<{ cents: number }>>`
      SELECT COALESCE(SUM(o.platform_fee_cents), 0)::int AS cents
      FROM orders o
      WHERE o.payment_status = 'CAPTURED'
        AND EXISTS (SELECT 1 FROM order_events e WHERE e.order_id = o.id AND e.type = 'COMPLETED' AND e.created_at >= ${from} AND e.created_at < ${to})`;
    return row?.cents ?? 0;
  }

  private async customerStats(since: Date): Promise<AdminOverviewDto["customers"]> {
    const [row] = await this.db.$queryRaw<Array<{ active: number; orders: number; completed: number; failed: number }>>`
      SELECT
        COUNT(DISTINCT o.user_id)::int AS active,
        COUNT(*)::int AS orders,
        COUNT(*) FILTER (WHERE o.status = 'COMPLETED')::int AS completed,
        COUNT(*) FILTER (WHERE o.status = 'CANCELLED' AND o.cancelled_by IN ('MERCHANT', 'SYSTEM'))::int AS failed
      FROM orders o
      WHERE o.created_at >= ${since}`;
    const settled = (row?.completed ?? 0) + (row?.failed ?? 0);
    return {
      active: row?.active ?? 0,
      orders: row?.orders ?? 0,
      completionPercent: settled > 0 ? Math.round(((row?.completed ?? 0) / settled) * 1000) / 10 : null,
    };
  }

  /** Oldest first: what has waited the longest comes first. */
  private async interventionQueue(incidentsSince: Date): Promise<AdminIntervention[]> {
    const [applications, contacts, orders] = await Promise.all([
      this.db.merchantApplication.findMany({
        where: { status: "PENDING" },
        orderBy: { createdAt: "asc" },
        take: 5,
        select: { id: true, createdAt: true, managerName: true, siret: true, shop: { select: { name: true, city: true } } },
      }),
      this.db.contactRequest.findMany({ where: { status: "NEW" }, orderBy: { createdAt: "asc" }, take: 5, select: { id: true, createdAt: true, fullName: true, motif: true, message: true } }),
      this.db.order.findMany({ where: { AND: [OPEN_INCIDENT_WHERE, { createdAt: { gte: incidentsSince } }] }, orderBy: { createdAt: "desc" }, take: 5, include: ORDER_ROW_INCLUDE }),
    ]);

    const queue: AdminIntervention[] = [
      ...applications.map((application) => ({
        kind: "APPLICATION" as const,
        id: application.id,
        title: `Demande d'ouverture — ${application.shop.name} (${application.shop.city})`,
        detail: `${application.managerName} • SIRET ${application.siret}`,
        createdAtIso: application.createdAt.toISOString(),
        href: `/admin/epiceries/demandes/${application.id}`,
        incident: null,
      })),
      ...contacts.map((contact) => ({
        kind: "CONTACT" as const,
        id: contact.id,
        title: `Message de ${contact.fullName}`,
        detail: contact.message.length > 110 ? `${contact.message.slice(0, 110)}…` : contact.message,
        createdAtIso: contact.createdAt.toISOString(),
        href: "/admin/clients?vue=messages",
        incident: null,
      })),
      ...orders.map((order) => {
        const incident = orderIncidentOf(order)!;
        return {
          kind: "ORDER" as const,
          id: order.id,
          title: `${INCIDENT_TITLES[incident]} — ${order.reference}`,
          detail: `${order.shop.name} • ${fullName(order.user)}`,
          createdAtIso: order.createdAt.toISOString(),
          href: `/admin/commandes/${order.id}`,
          incident,
        };
      }),
    ];
    return queue.sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso)).slice(0, 8);
  }

  private async topShops(since: Date, now: Date): Promise<AdminOverviewDto["topShops"]> {
    const rows = await this.db.$queryRaw<Array<{ shop_id: string; revenue: number; completed: number }>>`
      SELECT o.shop_id, SUM(oi.unit_price * oi.quantity)::float8 AS revenue, COUNT(DISTINCT o.id)::int AS completed
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id AND oi.is_available
      WHERE o.status = 'COMPLETED'
        AND EXISTS (SELECT 1 FROM order_events e WHERE e.order_id = o.id AND e.type = 'COMPLETED' AND e.created_at >= ${since} AND e.created_at < ${now})
      GROUP BY o.shop_id
      ORDER BY revenue DESC
      LIMIT 4`;
    if (rows.length === 0) return [];
    const ids = rows.map((row) => row.shop_id);
    const [shops, reliability] = await Promise.all([
      this.db.shop.findMany({ where: { id: { in: ids } }, select: { id: true, slug: true, name: true, city: true, imageUrl: true } }),
      this.db.$queryRaw<Array<{ shop_id: string; total: number; failed: number }>>`
        SELECT o.shop_id, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE o.status = 'CANCELLED' AND o.cancelled_by IN ('MERCHANT', 'SYSTEM'))::int AS failed
        FROM orders o WHERE o.shop_id = ANY(${ids}) AND o.created_at >= ${since} AND o.status <> 'AWAITING_PAYMENT'
        GROUP BY o.shop_id`,
    ]);
    const byId = new Map(shops.map((shop) => [shop.id, shop]));
    const reliabilityById = new Map(reliability.map((row) => [row.shop_id, row]));
    return rows.flatMap((row) => {
      const shop = byId.get(row.shop_id);
      if (!shop) return [];
      const stats = reliabilityById.get(row.shop_id);
      return [
        {
          ...shop,
          revenue: round2(row.revenue),
          completedOrders: row.completed,
          reliabilityPercent: stats && stats.total > 0 ? Math.round(((stats.total - stats.failed) / stats.total) * 1000) / 10 : null,
        },
      ];
    });
  }

  // ── Shops ──────────────────────────────────────────────────────────────────

  async listShops(query: AdminShopsQuery, now = new Date()): Promise<AdminShopsPage> {
    const search: Prisma.ShopWhereInput = query.q
      ? { OR: [{ name: contains(query.q) }, { city: contains(query.q) }, { postalCode: { startsWith: query.q } }, { application: { siret: { contains: query.q.replaceAll(" ", "") } } }] }
      : {};
    const where: Prisma.ShopWhereInput = { AND: [SHOP_FILTER_WHERE[query.filter], search] };

    const [rows, totalCount, counts] = await Promise.all([
      this.db.shop.findMany({
        where,
        // Applications waiting first, then alphabetical.
        orderBy: [{ status: "asc" }, { name: "asc" }],
        skip: query.cursor,
        take: query.limit,
        include: SHOP_ROW_INCLUDE,
      }),
      this.db.shop.count({ where }),
      this.countEach(ADMIN_SHOP_FILTERS, (filter) => this.db.shop.count({ where: { AND: [SHOP_FILTER_WHERE[filter], search] } })),
    ]);

    const shops = await this.toShopRows(rows, now);
    return { shops, counts, totalCount, nextCursor: nextCursorOf(query.cursor, query.limit, totalCount) };
  }

  private async toShopRows(rows: ShopRowSource[], now: Date): Promise<AdminShopRow[]> {
    const stats = await this.shopStats(
      rows.map((row) => row.id),
      new Date(now.getTime() - OVERVIEW_DAYS * DAY_MS)
    );
    return rows.map((row) => {
      const owner = row.members[0]?.user;
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        imageUrl: row.imageUrl,
        city: row.city,
        postalCode: row.postalCode,
        status: row.status,
        isListed: row.status === "ACTIVE" && row.openedAt !== null,
        ordersPaused: row.ordersPausedAt !== null,
        owner: owner ? { name: fullName(owner), email: owner.email } : row.application ? { name: row.application.managerName, email: row.application.email } : null,
        siret: row.application?.siret ?? null,
        application: row.application ? { id: row.application.id, status: row.application.status } : null,
        stripeAccountStatus: row.stripeAccountStatus,
        revenue30d: round2(stats.get(row.id)?.revenue ?? 0),
        orders30d: stats.get(row.id)?.orders ?? 0,
        services: toShopServices(row.services),
        zone: row.zone,
        createdAtIso: row.createdAt.toISOString(),
      };
    });
  }

  private async shopStats(ids: string[], since: Date): Promise<Map<string, { revenue: number; orders: number }>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db.$queryRaw<Array<{ shop_id: string; revenue: number; orders: number }>>`
      SELECT o.shop_id,
        COALESCE(SUM(oi.unit_price * oi.quantity) FILTER (WHERE o.status = 'COMPLETED' AND oi.is_available), 0)::float8 AS revenue,
        COUNT(DISTINCT o.id)::int AS orders
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      WHERE o.shop_id = ANY(${ids}) AND o.created_at >= ${since}
      GROUP BY o.shop_id`;
    return new Map(rows.map((row) => [row.shop_id, { revenue: row.revenue, orders: row.orders }]));
  }

  /**
   * Takes an approved shop offline (SUSPENDED: hidden from customers, no new
   * orders) or puts it back. Applications waiting for review go through the
   * application decision instead.
   */
  async setShopStatus(adminId: string, shopId: string, input: UpdateAdminShopStatusRequest): Promise<AdminShopRow> {
    const shop = await this.db.shop.findUnique({
      where: { id: shopId },
      include: {
        application: { select: { status: true, managerName: true, email: true } },
        members: { where: { role: "OWNER" }, take: 1, select: { user: { select: { firstName: true, email: true } } } },
      },
    });
    if (!shop) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");
    if (shop.status === "PENDING") throw AppError.conflict("SHOP_PENDING_REVIEW", "Cette épicerie attend la validation de sa demande d'ouverture : traitez d'abord son dossier.");
    if (shop.status === input.status) throw AppError.conflict("SHOP_STATUS_UNCHANGED", input.status === "ACTIVE" ? "Cette épicerie est déjà active." : "Cette épicerie est déjà suspendue.");

    if (input.status === "ACTIVE") {
      if (shop.application && shop.application.status !== "APPROVED") {
        throw AppError.conflict("APPLICATION_NOT_APPROVED", "La demande d'ouverture de cette épicerie a été refusée : elle ne peut pas être réactivée.");
      }
      const [located] = await this.db.$queryRaw<Array<{ ok: boolean }>>`SELECT location IS NOT NULL AS ok FROM shops WHERE id = ${shopId}`;
      if (!located?.ok) throw AppError.conflict("SHOP_NOT_LOCATED", "Cette épicerie n'a pas de position sur la carte : elle ne peut pas être remise en ligne.");
    }

    await this.db.shop.update({ where: { id: shopId }, data: { status: input.status } });
    this.logger.log(`Admin ${adminId} set shop ${shopId} to ${input.status}${input.reason ? ` (${input.reason})` : ""}`);

    const owner = shop.members[0]?.user;
    const to = owner?.email ?? shop.application?.email;
    const name = owner?.firstName ?? shop.application?.managerName ?? "";
    if (to) {
      if (input.status === "SUSPENDED") await this.mailer.sendShopSuspendedEmail(to, name, shop.name, input.reason?.trim() || null);
      else await this.mailer.sendShopReactivatedEmail(to, name, shop.name);
    }

    const updated = await this.db.shop.findUniqueOrThrow({ where: { id: shopId }, include: SHOP_ROW_INCLUDE });
    return (await this.toShopRows([updated], new Date()))[0]!;
  }

  /** The team corrects the services a shop shows on the listing (the shop edits them too, in Profil épicerie). */
  async setShopServices(adminId: string, shopId: string, input: UpdateAdminShopServicesRequest): Promise<AdminShopRow> {
    const exists = await this.db.shop.findUnique({ where: { id: shopId }, select: { id: true } });
    if (!exists) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");
    const updated = await this.db.shop.update({ where: { id: shopId }, data: { services: toShopServices(input.services) }, include: SHOP_ROW_INCLUDE });
    this.logger.log(`Admin ${adminId} set shop ${shopId} services to [${updated.services.join(", ")}]`);
    return (await this.toShopRows([updated], new Date()))[0]!;
  }

  /** The team attaches a shop to a zone (or detaches it with null) — also what a shop's geolocation does on its own when it has none. */
  async setShopZone(adminId: string, shopId: string, zoneId: string | null): Promise<AdminShopRow> {
    if (!(await this.db.shop.findUnique({ where: { id: shopId }, select: { id: true } }))) throw AppError.notFound("SHOP_NOT_FOUND", "Épicerie introuvable.");
    if (zoneId && !(await this.db.zone.findUnique({ where: { id: zoneId }, select: { id: true } }))) throw AppError.notFound("ZONE_NOT_FOUND", "Zone introuvable.");
    const updated = await this.db.shop.update({ where: { id: shopId }, data: { zoneId }, include: SHOP_ROW_INCLUDE });
    this.logger.log(`Admin ${adminId} set shop ${shopId} zone to ${updated.zone?.slug ?? "none"}`);
    return (await this.toShopRows([updated], new Date()))[0]!;
  }

  // ── Orders ─────────────────────────────────────────────────────────────────

  async listOrders(query: AdminOrdersQuery): Promise<AdminOrdersPage> {
    const search = this.orderSearch(query.q);
    const where: Prisma.OrderWhereInput = { AND: [ORDER_FILTER_WHERE[query.filter], search] };
    const [rows, totalCount, counts] = await Promise.all([
      this.db.order.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: query.cursor, take: query.limit, include: ORDER_ROW_INCLUDE }),
      this.db.order.count({ where }),
      this.countEach(ADMIN_ORDER_FILTERS, (filter) => this.db.order.count({ where: { AND: [ORDER_FILTER_WHERE[filter], search] } })),
    ]);
    return { orders: rows.map(toOrderRow), counts, totalCount, nextCursor: nextCursorOf(query.cursor, query.limit, totalCount) };
  }

  /** Every order of the filter (no paging), for the CSV export. */
  async ordersCsv(query: Pick<AdminOrdersQuery, "filter" | "q">): Promise<string> {
    const rows = await this.db.order.findMany({
      where: { AND: [ORDER_FILTER_WHERE[query.filter], this.orderSearch(query.q)] },
      orderBy: { createdAt: "desc" },
      take: 10_000,
      include: ORDER_ROW_INCLUDE,
    });
    const header = ["reference", "date", "epicerie", "ville", "client", "email", "statut", "paiement", "statut_paiement", "montant_commande", "montant_manquant", "incident"];
    const lines = rows.map((source) => {
      const row = toOrderRow(source);
      return [
        row.reference,
        row.createdAtIso,
        row.shop.name,
        row.shop.city,
        row.customer.name,
        row.customer.email,
        row.status,
        row.paymentMethod,
        row.paymentStatus,
        row.orderedAmount.toFixed(2),
        row.missingAmount.toFixed(2),
        row.incident ?? "",
      ]
        .map(csvCell)
        .join(",");
    });
    return [header.join(","), ...lines].join("\n");
  }

  async orderDetail(orderId: string): Promise<AdminOrderDetail> {
    const order = await this.db.order.findUnique({
      where: { id: orderId },
      include: { ...ORDER_ROW_INCLUDE, events: { orderBy: { createdAt: "asc" }, select: { type: true, actor: true, createdAt: true } } },
    });
    if (!order) throw AppError.notFound("ORDER_NOT_FOUND", "Commande introuvable.");
    const row = toOrderRow(order);
    const resolver = order.incidentResolvedById
      ? await this.db.user.findUnique({ where: { id: order.incidentResolvedById }, select: { firstName: true, lastName: true, email: true } })
      : null;
    return {
      ...row,
      refusalReason: order.refusalReason,
      note: order.note,
      shop: { id: order.shop.id, slug: order.shop.slug, name: order.shop.name, city: order.shop.city, phone: order.shop.phone },
      customer: { ...row.customer, phone: order.user.phoneNumber ? `${order.user.phoneCountryCode ?? ""} ${order.user.phoneNumber}`.trim() : null },
      items: order.items,
      events: order.events.map((event) => ({ type: event.type, actor: event.actor, createdAtIso: event.createdAt.toISOString() })),
      packingPhotoUrl: order.packingPhotoUrl,
      packingPhotoAtIso: order.packingPhotoAt?.toISOString() ?? null,
      authorizedAmountCents: order.authorizedAmountCents,
      capturedAmountCents: order.capturedAmountCents,
      platformFeeCents: order.platformFeeCents,
      incidentResolvedBy: order.incidentResolvedAt ? (resolver ? fullName(resolver) : "Administrateur") : null,
    };
  }

  /**
   * Marks an incident order as handled — it leaves the sidebar badge, the
   * overview queue and the "Incidents" tab (kept under "Incidents traités") —
   * or reopens it. Only orders that actually are incidents qualify.
   */
  async setIncidentResolved(adminId: string, orderId: string, resolved: boolean): Promise<AdminOrderDetail> {
    const order = await this.db.order.findFirst({ where: { id: orderId }, include: ORDER_ROW_INCLUDE });
    if (!order) throw AppError.notFound("ORDER_NOT_FOUND", "Commande introuvable.");
    if (!orderIncidentOf(order)) throw AppError.conflict("NOT_AN_INCIDENT", "Cette commande n'a pas d'incident à traiter.");
    if ((order.incidentResolvedAt !== null) !== resolved) {
      await this.db.order.update({
        where: { id: orderId },
        data: resolved ? { incidentResolvedAt: new Date(), incidentResolvedById: adminId } : { incidentResolvedAt: null, incidentResolvedById: null },
      });
      this.logger.log(`Admin ${adminId} ${resolved ? "resolved" : "reopened"} the incident of order ${orderId}`);
    }
    return this.orderDetail(orderId);
  }

  private orderSearch(q: string): Prisma.OrderWhereInput {
    if (!q) return {};
    return {
      OR: [
        { reference: contains(q) },
        { storeName: contains(q) },
        { user: { email: contains(q) } },
        { user: { firstName: contains(q) } },
        { user: { lastName: contains(q) } },
      ],
    };
  }

  // ── Users ──────────────────────────────────────────────────────────────────

  async listUsers(query: AdminUsersQuery): Promise<AdminUsersPage> {
    const search: Prisma.UserWhereInput = query.q ? { OR: [{ email: contains(query.q) }, { firstName: contains(query.q) }, { lastName: contains(query.q) }] } : {};
    const where: Prisma.UserWhereInput = { AND: [USER_FILTER_WHERE[query.filter], search] };
    const [rows, totalCount, counts] = await Promise.all([
      this.db.user.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: query.cursor, take: query.limit, include: { shopMemberships: { include: { shop: { select: { id: true, name: true } } } } } }),
      this.db.user.count({ where }),
      this.countEach(ADMIN_USER_FILTERS, (filter) => this.db.user.count({ where: { AND: [USER_FILTER_WHERE[filter], search] } })),
    ]);
    const stats = await this.userStats(rows.map((row) => row.id));
    return { users: rows.map((row) => toUserRow(row, stats.get(row.id))), counts, totalCount, nextCursor: nextCursorOf(query.cursor, query.limit, totalCount) };
  }

  async userDetail(userId: string): Promise<AdminUserDetail> {
    const user = await this.db.user.findUnique({
      where: { id: userId },
      include: { shopMemberships: { include: { shop: { select: { id: true, name: true } } } }, identities: { select: { provider: true } } },
    });
    if (!user) throw AppError.notFound("USER_NOT_FOUND", "Compte introuvable.");
    const [stats, orders] = await Promise.all([
      this.userStats([user.id]),
      this.db.order.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 10, include: ORDER_ROW_INCLUDE }),
    ]);
    return {
      ...toUserRow(user, stats.get(user.id)),
      phone: user.phoneNumber ? `${user.phoneCountryCode ?? ""} ${user.phoneNumber}`.trim() : null,
      signInMethods: [...(user.hasPassword ? (["PASSWORD"] as const) : []), ...user.identities.map(() => "GOOGLE" as const)],
      recentOrders: orders.map(toOrderRow),
    };
  }

  /**
   * Disabling blocks sign-in and refresh at once (every session revoked);
   * an access token already issued lapses within its 15 minutes. The team
   * can't lock itself out: admins and one's own account are refused.
   */
  async setUserActive(adminId: string, userId: string, isActive: boolean): Promise<AdminUserDetail> {
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { id: true, role: true, isActive: true, deletedAt: true } });
    if (!user) throw AppError.notFound("USER_NOT_FOUND", "Compte introuvable.");
    if (user.id === adminId) throw AppError.conflict("CANNOT_CHANGE_SELF", "Vous ne pouvez pas désactiver votre propre compte.");
    if (user.role === "ADMIN") throw AppError.conflict("CANNOT_CHANGE_ADMIN", "Un compte administrateur ne se désactive pas depuis cet écran.");
    if (user.deletedAt) throw AppError.conflict("ACCOUNT_DELETED", "Ce compte a été supprimé à la demande de son titulaire.");

    if (user.isActive !== isActive) {
      await this.db.$transaction([
        this.db.user.update({ where: { id: userId }, data: { isActive } }),
        ...(isActive ? [] : [this.db.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: "LOGOUT_ALL" } })]),
      ]);
      this.logger.log(`Admin ${adminId} ${isActive ? "re-enabled" : "disabled"} user ${userId}`);
    }
    return this.userDetail(userId);
  }

  /**
   * Grants or withdraws the platform team role. Only an active account with
   * a verified e-mail can join; nobody can change their own role, so the
   * team always keeps at least the admin making the change. Withdrawing
   * closes the person's sessions: the admin area stops at once (AdminGuard
   * re-reads the role) and their next sign-in carries the customer role.
   * Shop access is untouched: it comes from shop memberships, not the role.
   */
  async setUserAdmin(adminId: string, userId: string, isAdmin: boolean): Promise<AdminUserDetail> {
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { id: true, role: true, isActive: true, emailVerified: true, deletedAt: true } });
    if (!user) throw AppError.notFound("USER_NOT_FOUND", "Compte introuvable.");
    if (user.id === adminId) throw AppError.conflict("CANNOT_CHANGE_SELF", "Vous ne pouvez pas modifier votre propre rôle.");
    if (user.deletedAt) throw AppError.conflict("ACCOUNT_DELETED", "Ce compte a été supprimé à la demande de son titulaire.");
    if ((user.role === "ADMIN") === isAdmin) return this.userDetail(userId);

    if (isAdmin) {
      if (!user.isActive) throw AppError.conflict("ACCOUNT_DISABLED", "Réactivez d'abord ce compte avant de le nommer administrateur.");
      if (!user.emailVerified) throw AppError.conflict("EMAIL_NOT_VERIFIED", "Cette personne doit d'abord vérifier son adresse e-mail.");
      await this.db.user.update({ where: { id: userId }, data: { role: "ADMIN" } });
    } else {
      await this.db.$transaction([
        this.db.user.update({ where: { id: userId }, data: { role: "CUSTOMER" } }),
        this.db.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: "LOGOUT_ALL" } }),
      ]);
    }
    this.logger.log(`Admin ${adminId} ${isAdmin ? "granted" : "withdrew"} the admin role ${isAdmin ? "to" : "from"} user ${userId}`);
    return this.userDetail(userId);
  }

  private async userStats(ids: string[]): Promise<Map<string, { orders: number; spent: number; lastOrderAt: Date | null }>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db.$queryRaw<Array<{ user_id: string; orders: number; spent: number; last_order_at: Date | null }>>`
      SELECT o.user_id,
        COUNT(DISTINCT o.id)::int AS orders,
        COALESCE(SUM(oi.unit_price * oi.quantity) FILTER (WHERE o.status = 'COMPLETED' AND oi.is_available), 0)::float8 AS spent,
        MAX(o.created_at) AS last_order_at
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      WHERE o.user_id = ANY(${ids})
      GROUP BY o.user_id`;
    return new Map(rows.map((row) => [row.user_id, { orders: row.orders, spent: row.spent, lastOrderAt: row.last_order_at }]));
  }

  // ── Catalogue ──────────────────────────────────────────────────────────────

  async listCatalog(query: AdminCatalogQuery, now = new Date()): Promise<AdminCatalogPage> {
    const filters = this.catalogFilters(now);
    const search: Prisma.ProductWhereInput = query.q ? { OR: [{ name: contains(query.q) }, { shop: { name: contains(query.q) } }, { sku: contains(query.q) }] } : {};
    const where: Prisma.ProductWhereInput = { AND: [filters[query.filter], search] };
    const [rows, totalCount, counts, globalSheets] = await Promise.all([
      this.db.product.findMany({
        where,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        skip: query.cursor,
        take: query.limit,
        include: { shop: { select: { id: true, slug: true, name: true, city: true, status: true, openedAt: true } }, category: { select: { label: true } } },
      }),
      this.db.product.count({ where }),
      this.countEach(ADMIN_CATALOG_FILTERS, (filter) => this.db.product.count({ where: { AND: [filters[filter], search] } })),
      this.db.catalogProduct.count(),
    ]);
    const shortDatedLimit = now.getTime() + SHORT_DATED_DAYS * DAY_MS;
    const listings: AdminListing[] = rows.map((row) => {
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        packagingLabel: row.packagingLabel,
        imageUrl: row.imageUrl,
        shop: { id: row.shop.id, slug: row.shop.slug, name: row.shop.name, city: row.shop.city, isListed: row.shop.status === "ACTIVE" && row.shop.openedAt !== null },
        category: row.category.label,
        // What customers pay now: the regular price again once a promotion is over (see product-rules.effectivePrice).
        price: effectivePrice(row, now),
        compareAtPrice: isPromoRunning(row, now) ? row.compareAtPrice : null,
        stockQuantity: row.stockQuantity,
        stockUnit: row.stockUnit,
        isActive: row.isActive,
        expiresAtIso: row.expiresAt?.toISOString() ?? null,
        isShortDated: row.expiresAt !== null && row.expiresAt.getTime() <= shortDatedLimit,
        isFromGlobalCatalog: row.catalogProductId !== null,
      };
    });
    return { listings, counts, globalSheets, totalCount, nextCursor: nextCursorOf(query.cursor, query.limit, totalCount) };
  }

  /** Same definitions as the merchant's own stock chips (catalog/product-rules.ts). */
  private catalogFilters(now: Date): Record<AdminCatalogFilter, Prisma.ProductWhereInput> {
    return {
      all: {},
      "anti-gaspi": { isActive: true, stockQuantity: { gt: 0 }, expiresAt: { not: null, lte: new Date(now.getTime() + SHORT_DATED_DAYS * DAY_MS) } },
      promo: { isActive: true, ...runningPromoWhere(this.db.product.fields, now) },
      "out-of-stock": { isActive: true, stockQuantity: { lte: 0 } },
      inactive: { isActive: false },
    };
  }

  async listCatalogSheets(query: AdminCatalogSheetsQuery): Promise<AdminCatalogSheetsPage> {
    const where: Prisma.CatalogProductWhereInput = {
      ...(query.q ? { OR: [{ name: contains(query.q) }, { brand: contains(query.q) }, { reference: contains(query.q) }, { gtin: { startsWith: query.q } }] } : {}),
      ...(query.category ? { categorySlug: query.category } : {}),
      ...(query.subcategory ? { subcategory: query.subcategory } : {}),
    };
    const [rows, totalCount] = await Promise.all([
      this.db.catalogProduct.findMany({
        where,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        skip: query.cursor,
        take: query.limit,
        include: { _count: { select: { listings: true } }, createdByShop: { select: { id: true, name: true } } },
      }),
      this.db.catalogProduct.count({ where }),
    ]);
    return {
      sheets: rows.map((row) => ({
        id: row.id,
        reference: row.reference,
        gtin: row.gtin,
        name: row.name,
        brand: row.brand,
        category: row.categorySlug,
        subcategory: row.subcategory,
        packagingLabel: row.packagingLabel,
        imageUrl: row.imageUrl,
        origin: row.origin,
        listingsCount: row._count.listings,
        createdByShop: row.createdByShop,
        createdAtIso: row.createdAt.toISOString(),
      })),
      totalCount,
      nextCursor: nextCursorOf(query.cursor, query.limit, totalCount),
    };
  }

  // ── Finances ───────────────────────────────────────────────────────────────

  async finances(periodDays: number, now = new Date()): Promise<AdminFinancesDto> {
    const since = new Date(now.getTime() - periodDays * DAY_MS);
    const [volume, payments, byShop] = await Promise.all([
      this.completedVolume(since, now),
      this.db.$queryRaw<Array<{ payment_status: string; count: number; amount: number }>>`
        SELECT o.payment_status::text AS payment_status, COUNT(*)::int AS count,
          COALESCE(SUM(COALESCE(o.captured_amount_cents, o.authorized_amount_cents, 0)), 0)::float8 / 100 AS amount
        FROM orders o
        WHERE o.payment_method = 'ONLINE' AND o.created_at >= ${since}
        GROUP BY o.payment_status`,
      this.db.$queryRaw<Array<{ shop_id: string; card: number; fee: number; onsite: number }>>`
        SELECT o.shop_id,
          COALESCE(SUM(o.captured_amount_cents) FILTER (WHERE o.payment_status = 'CAPTURED'), 0)::float8 / 100 AS card,
          COALESCE(SUM(o.platform_fee_cents) FILTER (WHERE o.payment_status = 'CAPTURED'), 0)::float8 / 100 AS fee,
          COALESCE(SUM((SELECT SUM(oi.unit_price * oi.quantity) FROM order_items oi WHERE oi.order_id = o.id AND oi.is_available)) FILTER (WHERE o.payment_method = 'ONSITE'), 0)::float8 AS onsite
        FROM orders o
        WHERE o.status = 'COMPLETED'
          AND EXISTS (SELECT 1 FROM order_events e WHERE e.order_id = o.id AND e.type = 'COMPLETED' AND e.created_at >= ${since} AND e.created_at < ${now})
        GROUP BY o.shop_id`,
    ]);

    const outcome = (statuses: string[]) => {
      const matching = payments.filter((row) => statuses.includes(row.payment_status));
      return { count: matching.reduce((sum, row) => sum + row.count, 0), amount: round2(matching.reduce((sum, row) => sum + row.amount, 0)) };
    };
    const shops = await this.db.shop.findMany({ where: { id: { in: byShop.map((row) => row.shop_id) } }, select: { id: true, name: true, city: true, stripeAccountStatus: true } });
    const shopById = new Map(shops.map((shop) => [shop.id, shop]));
    const cardCaptured = byShop.reduce((sum, row) => sum + row.card, 0);
    const commission = byShop.reduce((sum, row) => sum + row.fee, 0);

    return {
      periodDays,
      salesVolume: round2(volume.all),
      cardCaptured: round2(cardCaptured),
      onsiteVolume: round2(volume.onsite),
      commission: { amount: round2(commission), percent: (await this.platformRules.get()).commissionPercent },
      payments: {
        all: outcome(["CAPTURED", "AUTHORIZED", "PENDING", "FAILED", "CANCELLED"]),
        succeeded: outcome(TRANSACTION_STATUSES.succeeded),
        pending: outcome(TRANSACTION_STATUSES.pending),
        failed: outcome(TRANSACTION_STATUSES.failed),
        cancelled: outcome(TRANSACTION_STATUSES.cancelled),
      },
      byShop: byShop
        .flatMap((row) => {
          const shop = shopById.get(row.shop_id);
          if (!shop) return [];
          return [
            {
              shop: { id: shop.id, name: shop.name, city: shop.city },
              stripeAccountStatus: shop.stripeAccountStatus,
              cardCaptured: round2(row.card),
              commission: round2(row.fee),
              net: round2(row.card - row.fee),
              onsiteVolume: round2(row.onsite),
            },
          ];
        })
        .sort((a, b) => b.cardCaptured + b.onsiteVolume - (a.cardCaptured + a.onsiteVolume)),
      stripeEnabled: this.payments.isEnabled(),
    };
  }

  async transactions(query: AdminTransactionsQuery, now = new Date()): Promise<AdminTransactionsPage> {
    const since = new Date(now.getTime() - Number(query.period) * DAY_MS);
    const where: Prisma.OrderWhereInput = {
      paymentMethod: "ONLINE",
      createdAt: { gte: since },
      ...(query.filter === "all" ? { paymentStatus: { not: "NONE" } } : { paymentStatus: { in: TRANSACTION_STATUSES[query.filter] } }),
    };
    const [rows, totalCount] = await Promise.all([
      this.db.order.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: query.cursor, take: query.limit, include: ORDER_ROW_INCLUDE }),
      this.db.order.count({ where }),
    ]);
    return {
      transactions: rows.map((row) => ({
        orderId: row.id,
        reference: row.reference,
        shopName: row.shop.name,
        customerName: fullName(row.user),
        paymentStatus: row.paymentStatus,
        amount: row.capturedAmountCents !== null ? row.capturedAmountCents / 100 : row.authorizedAmountCents !== null ? row.authorizedAmountCents / 100 : toOrderRow(row).orderedAmount,
        fee: row.platformFeeCents !== null ? row.platformFeeCents / 100 : null,
        createdAtIso: row.createdAt.toISOString(),
      })),
      totalCount,
      nextCursor: nextCursorOf(query.cursor, query.limit, totalCount),
    };
  }

  // ── Platform ───────────────────────────────────────────────────────────────

  /** Saves the order rules (validated by `updatePlatformRulesSchema`); new orders follow them, placed ones keep theirs. */
  /** "Accès restreint": only signed-in admins reach the site while it's on (enforced by apps/web's proxy). */
  async setSiteAccess(restricted: boolean, adminId: string): Promise<AdminPlatformDto> {
    await this.siteAccess.set(restricted, adminId);
    return this.platform();
  }

  async updateRules(rules: PlatformRules, adminId: string): Promise<AdminPlatformDto> {
    await this.platformRules.update(rules, adminId);
    return this.platform();
  }

  async platform(): Promise<AdminPlatformDto> {
    const [shopsByCity, waitlistByCity, admins] = await Promise.all([
      this.db.$queryRaw<Array<{ city: string; listed: number; pending: number }>>`
        SELECT city,
          COUNT(*) FILTER (WHERE status = 'ACTIVE' AND opened_at IS NOT NULL)::int AS listed,
          COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending
        FROM shops GROUP BY city`,
      this.db.$queryRaw<Array<{ city: string; count: number }>>`SELECT city, COUNT(*)::int AS count FROM waitlist_entries WHERE confirmed_at IS NOT NULL GROUP BY city`,
      this.db.user.findMany({ where: { role: "ADMIN", deletedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true, firstName: true, lastName: true, email: true, createdAt: true } }),
    ]);
    const zones = new Map<string, { city: string; listedShops: number; pendingShops: number; waitlistEntries: number }>();
    for (const row of shopsByCity) zones.set(row.city.toLowerCase(), { city: row.city, listedShops: row.listed, pendingShops: row.pending, waitlistEntries: 0 });
    for (const row of waitlistByCity) {
      const zone = zones.get(row.city.toLowerCase());
      if (zone) zone.waitlistEntries += row.count;
      else zones.set(row.city.toLowerCase(), { city: row.city, listedShops: 0, pendingShops: 0, waitlistEntries: row.count });
    }
    const push = pushConfigFromEnv();
    const rules = await this.platformRules.snapshot();
    const rulesUpdatedBy = rules.updatedById ? await this.db.user.findUnique({ where: { id: rules.updatedById }, select: { firstName: true, lastName: true, email: true } }) : null;
    const access = await this.siteAccess.snapshot();
    const accessUpdatedBy = access.updatedById ? await this.db.user.findUnique({ where: { id: access.updatedById }, select: { firstName: true, lastName: true, email: true } }) : null;

    return {
      rules: rules.rules,
      rulesUpdatedAtIso: rules.updatedAt?.toISOString() ?? null,
      rulesUpdatedBy: rulesUpdatedBy ? fullName(rulesUpdatedBy) : null,
      access: { restricted: access.restricted, updatedAtIso: access.updatedAt?.toISOString() ?? null, updatedBy: accessUpdatedBy ? fullName(accessUpdatedBy) : null },
      services: {
        emailVerificationRequired: process.env.AUTH_REQUIRE_EMAIL_VERIFICATION !== "false",
        cardPayments: this.payments.isEnabled(),
        webPush: Boolean(push.publicKey && push.privateKey),
        googleSignIn: this.google.isConfigured(),
      },
      zones: [...zones.values()].sort((a, b) => b.listedShops - a.listedShops || b.waitlistEntries - a.waitlistEntries || a.city.localeCompare(b.city)),
      admins: admins.map((admin) => ({ id: admin.id, name: fullName(admin), email: admin.email, createdAtIso: admin.createdAt.toISOString() })),
    };
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private async countEach<F extends string>(filters: readonly F[], count: (filter: F) => Promise<number>): Promise<Record<F, number>> {
    const values = await Promise.all(filters.map(count));
    return Object.fromEntries(filters.map((filter, index) => [filter, values[index]])) as Record<F, number>;
  }
}

function toOrderRow(order: OrderRowSource): AdminOrderRow {
  const ordered = order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const missing = order.items.reduce((sum, item) => (item.isAvailable ? sum : sum + item.unitPrice * item.quantity), 0);
  return {
    id: order.id,
    reference: order.reference,
    status: order.status,
    cancelledBy: order.cancelledBy,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    shop: { id: order.shop.id, name: order.shop.name, city: order.shop.city },
    customer: { id: order.user.id, name: fullName(order.user), email: order.user.email },
    orderedAmount: round2(ordered),
    missingAmount: round2(missing),
    incident: orderIncidentOf(order),
    incidentResolvedAtIso: order.incidentResolvedAt?.toISOString() ?? null,
    createdAtIso: order.createdAt.toISOString(),
    pickupStartIso: order.pickupStartAt.toISOString(),
    pickupEndIso: order.pickupEndAt.toISOString(),
  };
}

type UserRowSource = Prisma.UserGetPayload<{ include: { shopMemberships: { include: { shop: { select: { id: true; name: true } } } } } }>;

function toUserRow(user: UserRowSource, stats: { orders: number; spent: number; lastOrderAt: Date | null } | undefined): AdminUserRow {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    isDeleted: user.deletedAt !== null,
    emailVerified: user.emailVerified,
    shops: user.shopMemberships.map((membership) => ({ id: membership.shop.id, name: membership.shop.name, role: membership.role })),
    ordersCount: stats?.orders ?? 0,
    totalSpent: round2(stats?.spent ?? 0),
    lastOrderAtIso: stats?.lastOrderAt?.toISOString() ?? null,
    createdAtIso: user.createdAt.toISOString(),
  };
}

/** Formula-looking cells are neutralised so the export can't run anything in a spreadsheet. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
