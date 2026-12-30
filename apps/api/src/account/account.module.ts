import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { AccountController } from "./account.controller.js";
import { AccountDeletionService } from "./account-deletion.service.js";
import { AccountService } from "./account.service.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AccountController],
  providers: [AccountService, AccountDeletionService],
  exports: [AccountDeletionService],
})
export class AccountModule {}
