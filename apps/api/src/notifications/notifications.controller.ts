import { Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseFilters, UseGuards } from "@nestjs/common";
import { notificationCategoryOrAllSchema, notificationStatusFilterSchema } from "@42markets/contracts";
import { z } from "zod";

import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { NotificationsService } from "./notifications.service.js";

const listQuerySchema = z.object({
  status: notificationStatusFilterSchema.default("all"),
  category: notificationCategoryOrAllSchema.default("all"),
  cursor: z.coerce.number().int().nonnegative().default(0),
});

const countsQuerySchema = z.object({ status: notificationStatusFilterSchema.default("all") });

@Controller("api/v1/notifications")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  async list(
    @CurrentUser() user: AccessTokenPayload,
    @Query(new ZodValidationPipe(listQuerySchema)) query: z.infer<typeof listQuerySchema>
  ) {
    const data = await this.notifications.list(user.sub, query.status, query.category, query.cursor);
    return { success: true, message: "OK", data };
  }

  @Get("counts")
  async counts(
    @CurrentUser() user: AccessTokenPayload,
    @Query(new ZodValidationPipe(countsQuerySchema)) query: z.infer<typeof countsQuerySchema>
  ) {
    const data = await this.notifications.counts(user.sub, query.status);
    return { success: true, message: "OK", data };
  }

  @Post(":id/read")
  @HttpCode(HttpStatus.OK)
  async markAsRead(@CurrentUser() user: AccessTokenPayload, @Param("id") id: string) {
    await this.notifications.markAsRead(user.sub, id);
    return { success: true, message: "OK", data: {} };
  }

  @Post("read-all")
  @HttpCode(HttpStatus.OK)
  async markAllAsRead(@CurrentUser() user: AccessTokenPayload) {
    await this.notifications.markAllAsRead(user.sub);
    return { success: true, message: "OK", data: {} };
  }
}
