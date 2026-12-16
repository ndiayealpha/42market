import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { NewsletterController } from "./newsletter.controller.js";
import { NewsletterService } from "./newsletter.service.js";

/** Footer "Newsletter Bons Plans": public double opt-in sign-up; the list is read in the admin space. */
@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [NewsletterController],
  providers: [NewsletterService],
  exports: [NewsletterService],
})
export class NewsletterModule {}
