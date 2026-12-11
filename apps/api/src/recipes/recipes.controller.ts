import { Controller, Get, Param, Query, UseFilters } from "@nestjs/common";
import { type RecipesQuery, recipesQuerySchema } from "@42markets/contracts";

import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { RecipesService } from "./recipes.service.js";

/** Public, like the rest of the editorial content. */
@Controller("api/v1/recipes")
@UseFilters(AppExceptionFilter)
export class RecipesController {
  constructor(private readonly recipes: RecipesService) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(recipesQuerySchema)) query: RecipesQuery,
  ) {
    return {
      success: true,
      message: "OK",
      data: await this.recipes.list(query),
    };
  }

  @Get(":slug")
  async detail(@Param("slug") slug: string) {
    return {
      success: true,
      message: "OK",
      data: { recipe: await this.recipes.getBySlug(slug) },
    };
  }
}
