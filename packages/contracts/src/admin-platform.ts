import { z } from "zod";

import { isoTimestampSchema, pageMetaSchema, paginationQuerySchema } from "./common.js";
import { merchantApplicationStatusSchema } from "./admin.js";
import { shopStatusSchema } from "./merchant.js";
import { merchantServiceSchema } from "./shops.js";
import { orderActorSchema, orderStatusSchema } from "./orders.js";
import { paymentStatusSchema, stripeAccountStatusSchema } from "./payments.js";
import { platformRulesShapeSchema } from "./platform-rules.js";

/**
 * The platform team's supervision screens (Figma "Admin page"): overview,
 * shops, orders, customers, catalogue, finances, settings. Every figure is
 * computed from the database — nothing here is typed in by hand.
 *
 * Amounts are euros (the app's float convention, see `Order`), except
 * the `…Cents` fields which mirror Stripe's own integer cents.
 */

const searchText = z.string().trim().max(80).default("");

// ── Overview ─────────────────────────────────────────────────────────────────

/** Why an order needs a look from the team. */
export const ORDER_INCIDENTS = ["PAYMENT_FAILED", "REFUSED", "EXPIRED", "ITEMS_UNAVAILABLE"] as const;
export const orderIncidentSchema = z.enum(ORDER_INCIDENTS);
export type OrderIncident = z.infer<typeof orderIncidentSchema>;

export const adminInterventionSchema = z.object({
  kind: z.enum(["APPLICATION", "CONTACT", "ORDER"]),
  id: z.string(),
  title: z.string(),
  detail: z.string(),
  createdAtIso: isoTimestampSchema,
  /** Admin page that handles it. */
  href: z.string(),
  /** ORDER only. */
  incident: orderIncidentSchema.nullable(),
});
export type AdminIntervention = z.infer<typeof adminInterventionSchema>;

export const adminTopShopSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  city: z.string(),
  imageUrl: z.string().nullable(),
  /** Completed orders' handed-over items. */
  revenue: z.number(),
  completedOrders: z.number().int(),
  /** Share of the period's orders not refused / expired by the shop side (null without orders). */
  reliabilityPercent: z.number().nullable(),
});
export type AdminTopShop = z.infer<typeof adminTopShopSchema>;

export const adminOverviewSchema = z.object({
  periodDays: z.number().int(),
  /** Sales volume: completed orders' handed-over items, this period and the one before (trend). */
  salesVolume: z.object({ amount: z.number(), previousAmount: z.number() }),
  /** Platform fee kept on captured card payments this period. */
  commission: z.object({ amount: z.number(), percent: z.number() }),
  shops: z.object({
    /** Online for customers (ACTIVE and opened). */
    listed: z.number().int(),
    topCities: z.array(z.object({ city: z.string(), count: z.number().int() })),
    pendingApplications: z.number().int(),
    suspended: z.number().int(),
  }),
  customers: z.object({
    /** Distinct customers who ordered this period. */
    active: z.number().int(),
    orders: z.number().int(),
    /** Completed / (completed + refused + expired) this period, null without such orders. */
    completionPercent: z.number().nullable(),
  }),
  interventions: z.object({
    total: z.number().int(),
    pendingApplications: z.number().int(),
    newContactRequests: z.number().int(),
    orderIncidents: z.number().int(),
    /** The most urgent ones, oldest first. */
    queue: z.array(adminInterventionSchema),
  }),
  topShops: z.array(adminTopShopSchema),
});
export type AdminOverviewDto = z.infer<typeof adminOverviewSchema>;

// ── Shops ────────────────────────────────────────────────────────────────────

export const ADMIN_SHOP_FILTERS = ["all", "pending", "active", "suspended"] as const;
export const adminShopFilterSchema = z.enum(ADMIN_SHOP_FILTERS);
export type AdminShopFilter = z.infer<typeof adminShopFilterSchema>;

export const adminShopsQuerySchema = paginationQuerySchema(20).extend({ filter: adminShopFilterSchema.default("all"), q: searchText });
export type AdminShopsQuery = z.infer<typeof adminShopsQuerySchema>;

export const adminShopRowSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  imageUrl: z.string().nullable(),
  city: z.string(),
  postalCode: z.string().nullable(),
  status: shopStatusSchema,
  /** ACTIVE and opened by its team: visible to customers. */
  isListed: z.boolean(),
  ordersPaused: z.boolean(),
  owner: z.object({ name: z.string(), email: z.string() }).nullable(),
  siret: z.string().nullable(),
  application: z.object({ id: z.string(), status: merchantApplicationStatusSchema }).nullable(),
  stripeAccountStatus: stripeAccountStatusSchema,
  revenue30d: z.number(),
  orders30d: z.number().int(),
  /** In-store services shown on the listing (also edited by the shop in Profil épicerie). */
  services: z.array(merchantServiceSchema),
  /** The zone the shop is attached to (null = not placed yet). */
  zone: z.object({ id: z.string(), slug: z.string(), name: z.string() }).nullable(),
  createdAtIso: isoTimestampSchema,
});
export type AdminShopRow = z.infer<typeof adminShopRowSchema>;

export const adminShopsPageSchema = pageMetaSchema.extend({
  shops: z.array(adminShopRowSchema),
  counts: z.record(adminShopFilterSchema, z.number().int()),
});
export type AdminShopsPage = z.infer<typeof adminShopsPageSchema>;

/** Suspend a shop (offline for customers) or put an approved one back online. The reason is e-mailed to the shop. */
export const updateAdminShopStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
  reason: z.string().trim().max(500).optional(),
});
export type UpdateAdminShopStatusRequest = z.infer<typeof updateAdminShopStatusSchema>;

/** Replaces the shop's in-store services (Relais Colis, Transfert d'argent…). */
export const updateAdminShopServicesSchema = z.object({ services: z.array(merchantServiceSchema).max(5) });
export type UpdateAdminShopServicesRequest = z.infer<typeof updateAdminShopServicesSchema>;

// ── Orders ───────────────────────────────────────────────────────────────────

/** `incidents` = still to handle; `resolved` = incidents the team marked as handled. */
export const ADMIN_ORDER_FILTERS = ["all", "incidents", "resolved", "in-progress", "ready", "completed", "cancelled"] as const;
export const adminOrderFilterSchema = z.enum(ADMIN_ORDER_FILTERS);
export type AdminOrderFilter = z.infer<typeof adminOrderFilterSchema>;

export const adminOrdersQuerySchema = paginationQuerySchema(20).extend({ filter: adminOrderFilterSchema.default("all"), q: searchText });
export type AdminOrdersQuery = z.infer<typeof adminOrdersQuerySchema>;

export const adminOrderRowSchema = z.object({
  id: z.string(),
  reference: z.string(),
  status: orderStatusSchema,
  cancelledBy: orderActorSchema.nullable(),
  paymentMethod: z.enum(["ONLINE", "ONSITE"]),
  paymentStatus: paymentStatusSchema,
  shop: z.object({ id: z.string(), name: z.string(), city: z.string() }),
  customer: z.object({ id: z.string(), name: z.string(), email: z.string() }),
  /** Every item as ordered. */
  orderedAmount: z.number(),
  /** Items the shop marked unavailable (not charged). */
  missingAmount: z.number(),
  incident: orderIncidentSchema.nullable(),
  /** Set once the team marked the incident as handled. */
  incidentResolvedAtIso: isoTimestampSchema.nullable(),
  createdAtIso: isoTimestampSchema,
  pickupStartIso: isoTimestampSchema,
  pickupEndIso: isoTimestampSchema,
});
export type AdminOrderRow = z.infer<typeof adminOrderRowSchema>;

export const adminOrdersPageSchema = pageMetaSchema.extend({
  orders: z.array(adminOrderRowSchema),
  counts: z.record(adminOrderFilterSchema, z.number().int()),
});
export type AdminOrdersPage = z.infer<typeof adminOrdersPageSchema>;

/** Marks an incident order as handled (it leaves the badge and the queue) or reopens it. */
export const updateAdminOrderIncidentSchema = z.object({ resolved: z.boolean() });
export type UpdateAdminOrderIncidentRequest = z.infer<typeof updateAdminOrderIncidentSchema>;

export const ORDER_EVENT_TYPES = [
  "PLACED",
  "PREPARATION_STARTED",
  "READY",
  "COMPLETED",
  "REFUSED",
  "CANCELLED_BY_CUSTOMER",
  "EXPIRED",
  "PICKUP_PIN_REJECTED",
  "ITEMS_UNAVAILABLE",
  "PICKUP_REMINDER_SENT",
  "PAYMENT_AUTHORIZED",
  "PAYMENT_CAPTURED",
  "PAYMENT_CANCELLED",
  "PAYMENT_FAILED",
  "ACCEPTED",
  "ACCEPTANCE_EXPIRED",
] as const;

export const adminOrderDetailSchema = adminOrderRowSchema.extend({
  refusalReason: z.enum(["PRODUITS_MANQUANTS", "RUPTURE_STOCK", "BOUTIQUE_FERMEE"]).nullable(),
  note: z.string().nullable(),
  shop: z.object({ id: z.string(), slug: z.string(), name: z.string(), city: z.string(), phone: z.string().nullable() }),
  customer: z.object({ id: z.string(), name: z.string(), email: z.string(), phone: z.string().nullable() }),
  items: z.array(
    z.object({ name: z.string(), packagingLabel: z.string(), quantity: z.number().int(), unitPrice: z.number(), isAvailable: z.boolean() })
  ),
  events: z.array(z.object({ type: z.enum(ORDER_EVENT_TYPES), actor: orderActorSchema, createdAtIso: isoTimestampSchema })),
  packingPhotoUrl: z.string().nullable(),
  packingPhotoAtIso: isoTimestampSchema.nullable(),
  /** Admin who marked the incident as handled (name), null while it's open. */
  incidentResolvedBy: z.string().nullable(),
  authorizedAmountCents: z.number().int().nullable(),
  capturedAmountCents: z.number().int().nullable(),
  platformFeeCents: z.number().int().nullable(),
});
export type AdminOrderDetail = z.infer<typeof adminOrderDetailSchema>;

// ── Users ────────────────────────────────────────────────────────────────────

export const ADMIN_USER_FILTERS = ["all", "customers", "merchants", "admins", "disabled"] as const;
export const adminUserFilterSchema = z.enum(ADMIN_USER_FILTERS);
export type AdminUserFilter = z.infer<typeof adminUserFilterSchema>;

export const adminUsersQuerySchema = paginationQuerySchema(20).extend({ filter: adminUserFilterSchema.default("all"), q: searchText });
export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;

export const adminUserRowSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  role: z.enum(["CUSTOMER", "MERCHANT", "ADMIN"]),
  isActive: z.boolean(),
  /** Anonymised after an RGPD deletion. */
  isDeleted: z.boolean(),
  emailVerified: z.boolean(),
  shops: z.array(z.object({ id: z.string(), name: z.string(), role: z.enum(["OWNER", "MANAGER", "MEMBER"]) })),
  ordersCount: z.number().int(),
  /** Completed orders' handed-over items. */
  totalSpent: z.number(),
  lastOrderAtIso: isoTimestampSchema.nullable(),
  createdAtIso: isoTimestampSchema,
});
export type AdminUserRow = z.infer<typeof adminUserRowSchema>;

export const adminUsersPageSchema = pageMetaSchema.extend({
  users: z.array(adminUserRowSchema),
  counts: z.record(adminUserFilterSchema, z.number().int()),
});
export type AdminUsersPage = z.infer<typeof adminUsersPageSchema>;

export const adminUserDetailSchema = adminUserRowSchema.extend({
  phone: z.string().nullable(),
  signInMethods: z.array(z.enum(["PASSWORD", "GOOGLE"])),
  recentOrders: z.array(adminOrderRowSchema),
});
export type AdminUserDetail = z.infer<typeof adminUserDetailSchema>;

export const updateAdminUserSchema = z.object({ isActive: z.boolean() });
export type UpdateAdminUserRequest = z.infer<typeof updateAdminUserSchema>;

/** Grants or withdraws the platform team role (ADMIN ↔ CUSTOMER; shop access comes from memberships, not the role). */
export const updateAdminUserRoleSchema = z.object({ isAdmin: z.boolean() });
export type UpdateAdminUserRoleRequest = z.infer<typeof updateAdminUserRoleSchema>;

// ── Catalogue ────────────────────────────────────────────────────────────────

export const ADMIN_CATALOG_FILTERS = ["all", "anti-gaspi", "promo", "out-of-stock", "inactive"] as const;
export const adminCatalogFilterSchema = z.enum(ADMIN_CATALOG_FILTERS);
export type AdminCatalogFilter = z.infer<typeof adminCatalogFilterSchema>;

export const adminCatalogQuerySchema = paginationQuerySchema(20).extend({ filter: adminCatalogFilterSchema.default("all"), q: searchText });
export type AdminCatalogQuery = z.infer<typeof adminCatalogQuerySchema>;

export const adminListingSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  packagingLabel: z.string(),
  imageUrl: z.string().nullable(),
  shop: z.object({ id: z.string(), slug: z.string(), name: z.string(), city: z.string(), isListed: z.boolean() }),
  category: z.string(),
  price: z.number(),
  /** Set while a promo runs. */
  compareAtPrice: z.number().nullable(),
  stockQuantity: z.number().int(),
  stockUnit: z.string(),
  isActive: z.boolean(),
  expiresAtIso: isoTimestampSchema.nullable(),
  /** Expires within 3 days (anti-gaspi). */
  isShortDated: z.boolean(),
  /** Tied to a sheet of the global product base. */
  isFromGlobalCatalog: z.boolean(),
});
export type AdminListing = z.infer<typeof adminListingSchema>;

export const adminCatalogPageSchema = pageMetaSchema.extend({
  listings: z.array(adminListingSchema),
  counts: z.record(adminCatalogFilterSchema, z.number().int()),
  globalSheets: z.number().int(),
});
export type AdminCatalogPage = z.infer<typeof adminCatalogPageSchema>;

export const adminCatalogSheetsQuerySchema = paginationQuerySchema(20).extend({
  q: searchText,
  /** Aisle slug and canonical sub-aisle; empty = all. */
  category: z.string().max(60).default(""),
  subcategory: z.string().max(80).default(""),
});
export type AdminCatalogSheetsQuery = z.infer<typeof adminCatalogSheetsQuerySchema>;

/** A sheet of the global product base, shared by every shop that lists it. */
export const adminCatalogSheetSchema = z.object({
  id: z.string(),
  reference: z.string(),
  gtin: z.string().nullable(),
  name: z.string(),
  brand: z.string().nullable(),
  category: z.string(),
  subcategory: z.string().nullable(),
  packagingLabel: z.string(),
  imageUrl: z.string().nullable(),
  origin: z.string().nullable(),
  listingsCount: z.number().int(),
  createdByShop: z.object({ id: z.string(), name: z.string() }).nullable(),
  createdAtIso: isoTimestampSchema,
});
export type AdminCatalogSheet = z.infer<typeof adminCatalogSheetSchema>;

export const adminCatalogSheetsPageSchema = pageMetaSchema.extend({ sheets: z.array(adminCatalogSheetSchema) });
export type AdminCatalogSheetsPage = z.infer<typeof adminCatalogSheetsPageSchema>;

// ── Finances ─────────────────────────────────────────────────────────────────

export const ADMIN_FINANCE_PERIODS = ["7", "30", "90"] as const;
export const adminFinancePeriodSchema = z.enum(ADMIN_FINANCE_PERIODS);

export const ADMIN_TRANSACTION_FILTERS = ["all", "succeeded", "pending", "failed", "cancelled"] as const;
export const adminTransactionFilterSchema = z.enum(ADMIN_TRANSACTION_FILTERS);
export type AdminTransactionFilter = z.infer<typeof adminTransactionFilterSchema>;

export const adminFinancesQuerySchema = z.object({ period: adminFinancePeriodSchema.default("30") });

export const adminFinancesSchema = z.object({
  periodDays: z.number().int(),
  /** Completed orders' handed-over items, any payment method. */
  salesVolume: z.number(),
  /** Paid by card through Stripe (captured). */
  cardCaptured: z.number(),
  /** Paid at the counter (completed on-site orders). */
  onsiteVolume: z.number(),
  commission: z.object({ amount: z.number(), percent: z.number() }),
  /** Card payments by outcome over the period (orders placed in it). */
  payments: z.record(adminTransactionFilterSchema, z.object({ count: z.number().int(), amount: z.number() })),
  byShop: z.array(
    z.object({
      shop: z.object({ id: z.string(), name: z.string(), city: z.string() }),
      stripeAccountStatus: stripeAccountStatusSchema,
      cardCaptured: z.number(),
      commission: z.number(),
      /** Card money that goes to the shop's Stripe account. */
      net: z.number(),
      onsiteVolume: z.number(),
    })
  ),
  stripeEnabled: z.boolean(),
});
export type AdminFinancesDto = z.infer<typeof adminFinancesSchema>;

export const adminTransactionsQuerySchema = paginationQuerySchema(20).extend({
  filter: adminTransactionFilterSchema.default("all"),
  period: adminFinancePeriodSchema.default("30"),
});
export type AdminTransactionsQuery = z.infer<typeof adminTransactionsQuerySchema>;

export const adminTransactionSchema = z.object({
  orderId: z.string(),
  reference: z.string(),
  shopName: z.string(),
  customerName: z.string(),
  paymentStatus: paymentStatusSchema,
  /** Captured amount once captured, else the authorized / ordered one. */
  amount: z.number(),
  fee: z.number().nullable(),
  createdAtIso: isoTimestampSchema,
});
export type AdminTransaction = z.infer<typeof adminTransactionSchema>;

export const adminTransactionsPageSchema = pageMetaSchema.extend({ transactions: z.array(adminTransactionSchema) });
export type AdminTransactionsPage = z.infer<typeof adminTransactionsPageSchema>;

// ── Platform settings: editable rules (platform_settings) + env-driven services ─

export const adminPlatformSchema = z.object({
  rules: platformRulesShapeSchema,
  /** Last change of the rules (null = defaults never changed). */
  rulesUpdatedAtIso: isoTimestampSchema.nullable(),
  rulesUpdatedBy: z.string().nullable(),
  /** "Accès restreint" switch and who flipped it last. */
  access: z.object({ restricted: z.boolean(), updatedAtIso: isoTimestampSchema.nullable(), updatedBy: z.string().nullable() }),
  services: z.object({
    emailVerificationRequired: z.boolean(),
    cardPayments: z.boolean(),
    webPush: z.boolean(),
    googleSignIn: z.boolean(),
  }),
  zones: z.array(
    z.object({ city: z.string(), listedShops: z.number().int(), pendingShops: z.number().int(), waitlistEntries: z.number().int() })
  ),
  admins: z.array(z.object({ id: z.string(), name: z.string(), email: z.string(), createdAtIso: isoTimestampSchema })),
});
export type AdminPlatformDto = z.infer<typeof adminPlatformSchema>;
