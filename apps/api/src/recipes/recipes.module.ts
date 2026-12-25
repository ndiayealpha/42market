import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { RecipeReviewsController } from "./recipe-reviews.controller.js";
import { RecipeReviewsService } from "./recipe-reviews.service.js";
import { RecipesController } from "./recipes.controller.js";
import { RecipesService } from "./recipes.service.js";

/** Editorial recipes (moved from apps/web's static content into the database) and their customer reviews. */
@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [RecipesController, RecipeReviewsController],
  providers: [RecipesService, RecipeReviewsService],
})
export class RecipesModule {}
