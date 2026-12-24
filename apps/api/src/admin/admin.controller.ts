import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseFilters,
  UseGuards,
} from "@nestjs/common";
import {
  type ApproveAddressChangeRequest,
  approveAddressChangeSchema,
  type ApproveApplicationRequest,
  approveApplicationSchema,
  adminContactRequestsQuerySchema,
  merchantApplicationStatusSchema,
  type RejectAddressChangeRequest,
  rejectAddressChangeSchema,
  type RejectApplicationRequest,
  shopAddressChangeStatusSchema,
  type ShopAddressChangeStatusDto,
  rejectApplicationSchema,
  type UpdateContactRequestRequest,
  updateContactRequestSchema,
} from "@42markets/contracts";
import type { Response } from "express";
import type { z } from "zod";

import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { AdminGuard } from "./admin.guard.js";
import { WaitlistService } from "../waitlist/waitlist.service.js";
import { NewsletterService } from "../newsletter/newsletter.service.js";
import { AdminService } from "./admin.service.js";

/** The platform team's back-office: shop applications and contact messages. */
@Controller("api/v1/admin")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly waitlist: WaitlistService,
    private readonly newsletter: NewsletterService,
  ) {}

  @Get("summary")
  async summary() {
    return { success: true, message: "OK", data: await this.admin.summary() };
  }

  @Get("applications")
  async applications(
    @Query(
      "status",
      new ZodValidationPipe(merchantApplicationStatusSchema.default("PENDING")),
    )
    status: "PENDING" | "APPROVED" | "REJECTED",
  ) {
    return {
      success: true,
      message: "OK",
      data: { applications: await this.admin.listApplications(status) },
    };
  }

  @Post("applications/:id/approve")
  @HttpCode(HttpStatus.OK)
  async approve(
    @CurrentUser() user: AccessTokenPayload,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(approveApplicationSchema))
    body: ApproveApplicationRequest,
  ) {
    return {
      success: true,
      message: "Dossier validé : le gérant peut ouvrir sa boutique.",
      data: await this.admin.approve(user.sub, id, body ?? {}),
    };
  }

  @Post("applications/:id/reject")
  @HttpCode(HttpStatus.OK)
  async reject(
    @CurrentUser() user: AccessTokenPayload,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(rejectApplicationSchema))
    body: RejectApplicationRequest,
  ) {
    return {
      success: true,
      message: "Demande refusée.",
      data: await this.admin.reject(user.sub, id, body.reason),
    };
  }

  /** The applicant's Kbis, streamed — never a public URL. */
  @Get("applications/:id")
  async application(@Param("id") id: string) {
    return {
      success: true,
      message: "OK",
      data: await this.admin.application(id),
    };
  }

  @Get("applications/:id/kbis")
  async kbis(@Param("id") id: string, @Res() response: Response) {
    const file = await this.admin.kbis(id);
    response.setHeader("Content-Type", file.contentType);
    response.setHeader(
      "Content-Disposition",
      `inline; filename="${file.fileName.replace(/[^\w.-]/g, "_")}"`,
    );
    response.setHeader("Cache-Control", "private, no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.send(file.body);
  }

  // ── Address changes (a shop moving to another postal code) ──
  @Get("address-changes")
  async addressChanges(
    @Query(
      "status",
      new ZodValidationPipe(shopAddressChangeStatusSchema.default("PENDING")),
    )
    status: ShopAddressChangeStatusDto,
  ) {
    return {
      success: true,
      message: "OK",
      data: { requests: await this.admin.listAddressChanges(status) },
    };
  }

  @Post("address-changes/:id/approve")
  @HttpCode(HttpStatus.OK)
  async approveAddressChange(
    @CurrentUser() user: AccessTokenPayload,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(approveAddressChangeSchema))
    body: ApproveAddressChangeRequest,
  ) {
    return {
      success: true,
      message: "Nouvelle adresse validée.",
      data: await this.admin.approveAddressChange(user.sub, id, body ?? {}),
    };
  }

  @Post("address-changes/:id/reject")
  @HttpCode(HttpStatus.OK)
  async rejectAddressChange(
    @CurrentUser() user: AccessTokenPayload,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(rejectAddressChangeSchema))
    body: RejectAddressChangeRequest,
  ) {
    return {
      success: true,
      message: "Changement d'adresse refusé.",
      data: await this.admin.rejectAddressChange(user.sub, id, body.reason),
    };
  }

  // ── Waitlist ("pas d'épicerie près de chez moi") ──
  @Get("waitlist")
  async waitlistAreas() {
    return { success: true, message: "OK", data: await this.waitlist.areas() };
  }

  /** Confirmed entries as CSV (e-mails included: team only, never cached). */
  @Get("waitlist.csv")
  async waitlistCsv(@Res() response: Response) {
    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader(
      "Content-Disposition",
      'attachment; filename="liste-attente.csv"',
    );
    response.setHeader("Cache-Control", "private, no-store");
    // BOM: Excel reads the accents as UTF-8.
    response.send(`\uFEFF${await this.waitlist.csv()}`);
  }

  // ── Newsletter Bons Plans (footer) ──
  @Get("newsletter")
  async newsletterSubscribers() {
    return { success: true, message: "OK", data: await this.newsletter.list() };
  }

  /** Active subscribers as CSV (e-mails included: team only, never cached). */
  @Get("newsletter.csv")
  async newsletterCsv(@Res() response: Response) {
    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader(
      "Content-Disposition",
      'attachment; filename="newsletter-abonnes.csv"',
    );
    response.setHeader("Cache-Control", "private, no-store");
    // BOM: Excel reads the accents as UTF-8.
    response.send(`\uFEFF${await this.newsletter.csv()}`);
  }

  @Get("contact-requests")
  async contactRequests(
    @Query(new ZodValidationPipe(adminContactRequestsQuerySchema))
    query: z.infer<typeof adminContactRequestsQuerySchema>,
  ) {
    return {
      success: true,
      message: "OK",
      data: await this.admin.listContactRequests(query),
    };
  }

  @Patch("contact-requests/:id")
  async updateContactRequest(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateContactRequestSchema))
    body: UpdateContactRequestRequest,
  ) {
    return {
      success: true,
      message: "Message mis à jour.",
      data: await this.admin.setContactRequestStatus(id, body.status),
    };
  }
}
