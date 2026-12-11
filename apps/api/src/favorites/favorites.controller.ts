import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Put, Query, UseFilters, UseGuards } from "@nestjs/common";
import { type FavoriteKindDto, favoriteKindSchema } from "@42markets/contracts";
import { z } from "zod";

import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { FavoritesService } from "./favorites.service.js";

const favoritesQuerySchema = z.object({ kind: favoriteKindSchema.default("product") });

@Controller("api/v1/favorites")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard)
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  @Get()
  async list(@CurrentUser() user: AccessTokenPayload, @Query(new ZodValidationPipe(favoritesQuerySchema)) query: { kind: FavoriteKindDto }) {
    const itemIds = await this.favorites.getIds(user.sub, query.kind);
    return { success: true, message: "OK", data: { itemIds } };
  }

  @Put(":kind/:itemId")
  @HttpCode(HttpStatus.OK)
  async add(
    @CurrentUser() user: AccessTokenPayload,
    @Param("kind", new ZodValidationPipe(favoriteKindSchema)) kind: FavoriteKindDto,
    @Param("itemId") itemId: string
  ) {
    await this.favorites.add(user.sub, kind, itemId);
    return { success: true, message: "Ajouté aux favoris.", data: {} };
  }

  @Delete(":kind/:itemId")
  @HttpCode(HttpStatus.OK)
  async remove(
    @CurrentUser() user: AccessTokenPayload,
    @Param("kind", new ZodValidationPipe(favoriteKindSchema)) kind: FavoriteKindDto,
    @Param("itemId") itemId: string
  ) {
    await this.favorites.remove(user.sub, kind, itemId);
    return { success: true, message: "Retiré des favoris.", data: {} };
  }
}
