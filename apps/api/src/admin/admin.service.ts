import {
  type AdminAddressChangeDto,
  type AdminApplicationDto,
  type AdminContactRequestDto,
  type AdminContactRequestsPageResponse,
  nextCursorOf,
  type AdminSummaryDto,
  type ApproveAddressChangeRequest,
  type ApproveApplicationRequest,
  type ContactMotifDto,
  type ShopReadinessDto,
} from "@42markets/contracts";
import { Injectable } from "@nestjs/common";
import type {
  ContactRequestStatus,
  MerchantApplicationStatus,
  Prisma,
  ShopAddressChangeStatus,
} from "@42markets/db";

import { MailerService } from "../auth/mailer.service.js";
import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import {
  type StoredObject,
  StorageService,
} from "../storage/storage.service.js";
import { ShopReadinessService } from "../merchant/shop-readiness.js";
import { setShopLocation } from "../shops/shop-location.js";
import { GeocodingService } from "./geocoding.service.js";
import { AdminPlatformService } from "./admin-platform.service.js";

const APPLICATION_INCLUDE = {
  shop: {
    select: {
      id: true,
      slug: true,
      name: true,
      status: true,
      street: true,
      postalCode: true,
      city: true,
    },
  },
} as const;
type ApplicationRow = Prisma.MerchantApplicationGetPayload<{
  include: typeof APPLICATION_INCLUDE;
}>;

const ADDRESS_CHANGE_INCLUDE = {
  shop: {
    select: {
      id: true,
      slug: true,
      name: true,
      street: true,
      postalCode: true,
      city: true,
      application: { select: { email: true, managerName: true } },
    },
  },
  requestedBy: { select: { firstName: true, lastName: true, email: true } },
} as const;
type AddressChangeRow = Prisma.ShopAddressChangeRequestGetPayload<{
  include: typeof ADDRESS_CHANGE_INCLUDE;
}>;

const PAGE_SIZE = 50;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly geocoding: GeocodingService,
    private readonly mailer: MailerService,
    private readonly storage: StorageService,
    private readonly readiness: ShopReadinessService,
    private readonly platform: AdminPlatformService,
  ) {}

  private get db() {
    return this.prisma.client;
  }

  async summary(): Promise<AdminSummaryDto> {
    const [
      pendingApplications,
      pendingAddressChanges,
      newContactRequests,
      orderIncidents,
    ] = await Promise.all([
      this.db.merchantApplication.count({ where: { status: "PENDING" } }),
      this.db.shopAddressChangeRequest.count({ where: { status: "PENDING" } }),
      this.db.contactRequest.count({ where: { status: "NEW" } }),
      this.platform.recentIncidentCount(),
    ]);
    return {
      pendingApplications,
      pendingAddressChanges,
      newContactRequests,
      orderIncidents,
    };
  }

  // ── Applications ───────────────────────────────────────────────────────────

  async listApplications(
    status: MerchantApplicationStatus,
  ): Promise<AdminApplicationDto[]> {
    const rows = await this.db.merchantApplication.findMany({
      where: { status },
      include: APPLICATION_INCLUDE,
      orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
      take: PAGE_SIZE,
    });
    const located = await this.locatedShopIds(rows.map((row) => row.shop.id));
    const readiness = await this.readinessOf(rows);
    return rows.map((row) =>
      toApplicationDto(
        row,
        located.has(row.shop.id),
        readiness.get(row.shop.id) ?? null,
      ),
    );
  }

  /**
   * Puts the shop online. It needs a map position first: geocoded from its
   * address unless the team gives coordinates (422 GEOCODING_FAILED asks for
   * them when the address can't be placed).
   */
  async approve(
    reviewerId: string,
    applicationId: string,
    input: ApproveApplicationRequest,
  ): Promise<AdminApplicationDto> {
    const application = await this.findApplication(applicationId);
    if (application.status !== "PENDING")
      throw AppError.conflict(
        "APPLICATION_ALREADY_REVIEWED",
        "Cette demande a déjà été traitée.",
      );

    let point =
      input.latitude !== undefined && input.longitude !== undefined
        ? { latitude: input.latitude, longitude: input.longitude }
        : null;
    point ??= await this.geocoding.geocode(application.shop);
    if (!point) {
      throw new AppError(
        422,
        "GEOCODING_FAILED",
        "Adresse introuvable dans la Base Adresse Nationale : vérifiez-la, ou indiquez la latitude et la longitude de l'épicerie.",
      );
    }

    const now = new Date();
    await this.db.$transaction(async (tx) => {
      const updated = await tx.merchantApplication.updateMany({
        where: { id: application.id, status: "PENDING" },
        data: { status: "APPROVED", reviewedAt: now, reviewedById: reviewerId },
      });
      if (updated.count === 0)
        throw AppError.conflict(
          "APPLICATION_ALREADY_REVIEWED",
          "Cette demande a déjà été traitée.",
        );
      await tx.shop.update({
        where: { id: application.shop.id },
        data: { status: "ACTIVE" },
      });
      await setShopLocation(tx, application.shop.id, point);
    });
    await this.mailer.sendApplicationApprovedEmail(
      application.email,
      application.managerName,
      application.shop.name,
    );
    const approved = await this.findApplication(applicationId);
    return toApplicationDto(
      approved,
      true,
      (await this.readinessOf([approved])).get(approved.shop.id) ?? null,
    );
  }

  /** The shop stays offline (SUSPENDED), its owner keeps the account; the reason is e-mailed. */
  async reject(
    reviewerId: string,
    applicationId: string,
    reason: string,
  ): Promise<AdminApplicationDto> {
    const application = await this.findApplication(applicationId);
    if (application.status !== "PENDING")
      throw AppError.conflict(
        "APPLICATION_ALREADY_REVIEWED",
        "Cette demande a déjà été traitée.",
      );

    await this.db.$transaction(async (tx) => {
      const updated = await tx.merchantApplication.updateMany({
        where: { id: application.id, status: "PENDING" },
        data: {
          status: "REJECTED",
          reviewedAt: new Date(),
          reviewedById: reviewerId,
          rejectionReason: reason,
        },
      });
      if (updated.count === 0)
        throw AppError.conflict(
          "APPLICATION_ALREADY_REVIEWED",
          "Cette demande a déjà été traitée.",
        );
      await tx.shop.update({
        where: { id: application.shop.id },
        data: { status: "SUSPENDED" },
      });
    });
    await this.mailer.sendApplicationRejectedEmail(
      application.email,
      application.managerName,
      application.shop.name,
      reason,
    );
    const located = await this.locatedShopIds([application.shop.id]);
    return toApplicationDto(
      await this.findApplication(applicationId),
      located.has(application.shop.id),
      null,
    );
  }

  async application(applicationId: string): Promise<AdminApplicationDto> {
    const application = await this.findApplication(applicationId);
    const [located, readiness] = await Promise.all([
      this.locatedShopIds([application.shop.id]),
      this.readinessOf([application]),
    ]);
    return toApplicationDto(
      application,
      located.has(application.shop.id),
      readiness.get(application.shop.id) ?? null,
    );
  }

  async kbis(
    applicationId: string,
  ): Promise<StoredObject & { fileName: string }> {
    const application = await this.findApplication(applicationId);
    const object = application.kbisStorageKey
      ? await this.storage.get(application.kbisStorageKey)
      : null;
    if (!object)
      throw AppError.notFound(
        "KBIS_NOT_FOUND",
        "Aucun fichier Kbis n'a été envoyé avec cette demande.",
      );
    return { ...object, fileName: application.kbisFileName };
  }

  private async findApplication(id: string): Promise<ApplicationRow> {
    const application = await this.db.merchantApplication.findUnique({
      where: { id },
      include: APPLICATION_INCLUDE,
    });
    if (!application)
      throw AppError.notFound("APPLICATION_NOT_FOUND", "Demande introuvable.");
    return application;
  }

  /** The checklist of each approved application's shop (the others aren't meant to open). */
  private async readinessOf(
    rows: ApplicationRow[],
  ): Promise<Map<string, ShopReadinessDto>> {
    const approved = rows.filter((row) => row.status === "APPROVED");
    const entries = await Promise.all(
      approved.map(
        async (row) =>
          [row.shop.id, await this.readiness.readiness(row.shop.id)] as const,
      ),
    );
    return new Map(entries);
  }

  private async locatedShopIds(shopIds: string[]): Promise<Set<string>> {
    if (shopIds.length === 0) return new Set();
    const rows = await this.db.$queryRaw<
      Array<{ id: string }>
    >`SELECT id FROM shops WHERE id = ANY(${shopIds}) AND location IS NOT NULL`;
    return new Set(rows.map((row) => row.id));
  }

  // ── Address changes (a shop moving to another postal code) ────────────────

  async listAddressChanges(
    status: ShopAddressChangeStatus,
  ): Promise<AdminAddressChangeDto[]> {
    const rows = await this.db.shopAddressChangeRequest.findMany({
      where: { status },
      include: ADDRESS_CHANGE_INCLUDE,
      orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
      take: PAGE_SIZE,
    });
    return rows.map(toAddressChangeDto);
  }

  /**
   * Moves the shop: new address, new map position (geocoded unless the team
   * gives coordinates — 422 GEOCODING_FAILED asks for them), and its listing
   * area tag is cleared (it named a part of the former town).
   */
  async approveAddressChange(
    reviewerId: string,
    requestId: string,
    input: ApproveAddressChangeRequest,
  ): Promise<AdminAddressChangeDto> {
    const request = await this.findAddressChange(requestId);
    if (request.status !== "PENDING")
      throw AppError.conflict(
        "ADDRESS_CHANGE_ALREADY_REVIEWED",
        "Cette demande a déjà été traitée.",
      );

    let point =
      input.latitude !== undefined && input.longitude !== undefined
        ? { latitude: input.latitude, longitude: input.longitude }
        : null;
    point ??= await this.geocoding.geocode(request);
    if (!point) {
      throw new AppError(
        422,
        "GEOCODING_FAILED",
        "Adresse introuvable dans la Base Adresse Nationale : vérifiez-la, ou indiquez la latitude et la longitude de l'épicerie.",
      );
    }

    await this.db.$transaction(async (tx) => {
      const updated = await tx.shopAddressChangeRequest.updateMany({
        where: { id: request.id, status: "PENDING" },
        data: {
          status: "APPROVED",
          reviewedAt: new Date(),
          reviewedById: reviewerId,
        },
      });
      if (updated.count === 0)
        throw AppError.conflict(
          "ADDRESS_CHANGE_ALREADY_REVIEWED",
          "Cette demande a déjà été traitée.",
        );
      await tx.shop.update({
        where: { id: request.shopId },
        data: {
          street: request.street,
          postalCode: request.postalCode,
          city: request.city,
          neighborhood: null,
        },
      });
      await setShopLocation(tx, request.shopId, point);
    });
    const recipient = addressChangeRecipient(request);
    if (recipient)
      await this.mailer.sendAddressChangeApprovedEmail(
        recipient.email,
        recipient.name,
        request.shop.name,
        formatAddress(request),
      );
    return toAddressChangeDto(await this.findAddressChange(requestId));
  }

  /** The shop keeps its current address; the reason is e-mailed to whoever asked. */
  async rejectAddressChange(
    reviewerId: string,
    requestId: string,
    reason: string,
  ): Promise<AdminAddressChangeDto> {
    const request = await this.findAddressChange(requestId);
    if (request.status !== "PENDING")
      throw AppError.conflict(
        "ADDRESS_CHANGE_ALREADY_REVIEWED",
        "Cette demande a déjà été traitée.",
      );
    const updated = await this.db.shopAddressChangeRequest.updateMany({
      where: { id: request.id, status: "PENDING" },
      data: {
        status: "REJECTED",
        reviewedAt: new Date(),
        reviewedById: reviewerId,
        rejectionReason: reason,
      },
    });
    if (updated.count === 0)
      throw AppError.conflict(
        "ADDRESS_CHANGE_ALREADY_REVIEWED",
        "Cette demande a déjà été traitée.",
      );
    const recipient = addressChangeRecipient(request);
    if (recipient)
      await this.mailer.sendAddressChangeRejectedEmail(
        recipient.email,
        recipient.name,
        request.shop.name,
        formatAddress(request),
        reason,
      );
    return toAddressChangeDto(await this.findAddressChange(requestId));
  }

  private async findAddressChange(id: string): Promise<AddressChangeRow> {
    const request = await this.db.shopAddressChangeRequest.findUnique({
      where: { id },
      include: ADDRESS_CHANGE_INCLUDE,
    });
    if (!request)
      throw AppError.notFound(
        "ADDRESS_CHANGE_NOT_FOUND",
        "Demande introuvable.",
      );
    return request;
  }

  // ── Contact messages ───────────────────────────────────────────────────────

  /** To handle: oldest first (first come, first served). Handled: most recent first. */
  async listContactRequests(query: {
    status: ContactRequestStatus;
    cursor: number;
    limit: number;
  }): Promise<AdminContactRequestsPageResponse> {
    const where = { status: query.status };
    const [rows, totalCount] = await Promise.all([
      this.db.contactRequest.findMany({
        where,
        include: { shop: { select: { slug: true, name: true } } },
        orderBy: [
          { createdAt: query.status === "NEW" ? "asc" : "desc" },
          { id: "asc" },
        ],
        skip: query.cursor,
        take: query.limit,
      }),
      this.db.contactRequest.count({ where }),
    ]);
    return {
      requests: rows.map(toContactRequestDto),
      nextCursor: nextCursorOf(query.cursor, query.limit, totalCount),
      totalCount,
    };
  }

  async setContactRequestStatus(
    id: string,
    status: ContactRequestStatus,
  ): Promise<AdminContactRequestDto> {
    const existing = await this.db.contactRequest.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing)
      throw AppError.notFound(
        "CONTACT_REQUEST_NOT_FOUND",
        "Message introuvable.",
      );
    const row = await this.db.contactRequest.update({
      where: { id },
      data: { status, handledAt: status === "HANDLED" ? new Date() : null },
      include: { shop: { select: { slug: true, name: true } } },
    });
    return toContactRequestDto(row);
  }
}

function toApplicationDto(
  row: ApplicationRow,
  hasLocation: boolean,
  readiness: ShopReadinessDto | null,
): AdminApplicationDto {
  return {
    id: row.id,
    status: row.status,
    createdAtIso: row.createdAt.toISOString(),
    reviewedAtIso: row.reviewedAt?.toISOString() ?? null,
    rejectionReason: row.rejectionReason,
    managerName: row.managerName,
    email: row.email,
    phone: row.phone,
    siret: row.siret,
    specialties: row.specialties,
    services: row.services,
    estimatedReferenceCount: row.estimatedReferenceCount,
    kbisFileName: row.kbisFileName,
    hasKbisFile: row.kbisStorageKey !== null,
    shop: { ...row.shop, hasLocation },
    readiness,
  };
}

function toAddressChangeDto(row: AddressChangeRow): AdminAddressChangeDto {
  const requester = row.requestedBy
    ? `${row.requestedBy.firstName} ${row.requestedBy.lastName}`.trim()
    : null;
  return {
    id: row.id,
    status: row.status,
    createdAtIso: row.createdAt.toISOString(),
    reviewedAtIso: row.reviewedAt?.toISOString() ?? null,
    rejectionReason: row.rejectionReason,
    requestedByName: requester || null,
    shop: { id: row.shop.id, slug: row.shop.slug, name: row.shop.name },
    currentAddress: {
      street: row.shop.street,
      postalCode: row.shop.postalCode,
      city: row.shop.city,
    },
    requestedAddress: {
      street: row.street,
      postalCode: row.postalCode,
      city: row.city,
    },
  };
}

/** Whoever asked; the shop's application contact when that account is gone. */
function addressChangeRecipient(
  row: AddressChangeRow,
): { email: string; name: string } | null {
  if (row.requestedBy)
    return { email: row.requestedBy.email, name: row.requestedBy.firstName };
  if (row.shop.application)
    return {
      email: row.shop.application.email,
      name: row.shop.application.managerName,
    };
  return null;
}

function formatAddress(address: {
  street: string | null;
  postalCode: string;
  city: string;
}): string {
  return [address.street, `${address.postalCode} ${address.city}`]
    .filter(Boolean)
    .join(", ");
}

function toContactRequestDto(
  row: Prisma.ContactRequestGetPayload<{
    include: { shop: { select: { slug: true; name: true } } };
  }>,
): AdminContactRequestDto {
  return {
    id: row.id,
    fullName: row.fullName,
    phone: row.phone,
    motif: row.motif.toLowerCase().replaceAll("_", "-") as ContactMotifDto,
    message: row.message,
    shop: row.shop,
    status: row.status,
    createdAtIso: row.createdAt.toISOString(),
    handledAtIso: row.handledAt?.toISOString() ?? null,
  };
}
