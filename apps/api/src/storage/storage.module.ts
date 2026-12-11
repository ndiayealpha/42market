import { Global, Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { MediaController } from "./media.controller.js";
import { StorageService } from "./storage.service.js";
import { UploadsController } from "./uploads.controller.js";
import { UploadsService } from "./uploads.service.js";

@Global()
@Module({
  // JwtAuthGuard (uploads) needs TokenService.
  imports: [AuthModule],
  controllers: [MediaController, UploadsController],
  providers: [StorageService, UploadsService],
  exports: [StorageService, UploadsService],
})
export class StorageModule {}
