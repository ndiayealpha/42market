import { Controller, HttpCode, HttpStatus, Post, UploadedFile, UseFilters, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { KBIS_UPLOAD_RULES } from "@42markets/contracts";

import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { type UploadedFileLike, UploadsService } from "./uploads.service.js";

/** Multer keeps the file in memory; anything over the limit is cut off (and refused by UploadsService). */
export const fileInterceptor = (maxBytes: number) => FileInterceptor("file", { limits: { fileSize: maxBytes + 1, files: 1 } });

@Controller("api/v1/uploads")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard)
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  /** Step 1 of "Ouvrir ma boutique": the Kbis, before the application itself. */
  @Post("kbis")
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(fileInterceptor(KBIS_UPLOAD_RULES.maxBytes))
  async kbis(@CurrentUser() user: AccessTokenPayload, @UploadedFile() file?: UploadedFileLike) {
    return { success: true, message: "Kbis reçu.", data: await this.uploads.saveKbis(user.sub, file) };
  }
}
