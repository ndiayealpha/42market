import { Controller, Get, Param, Res } from "@nestjs/common";
import type { Response } from "express";

import { StorageService } from "./storage.service.js";

/** PUBLIC — serves "public/…" objects only (shop and product photos). Keys are random and never reused, so they cache forever. */
@Controller("api/v1/media")
export class MediaController {
  constructor(private readonly storage: StorageService) {}

  @Get("public/*key")
  async publicObject(@Param("key") key: string | string[], @Res() response: Response) {
    const path = Array.isArray(key) ? key.join("/") : key;
    const object = path.includes("..") ? null : await this.storage.get(`public/${path}`);
    if (!object) {
      response.status(404).json({ success: false, message: "Fichier introuvable.", code: "MEDIA_NOT_FOUND" });
      return;
    }
    response.setHeader("Content-Type", object.contentType);
    response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.send(object.body);
  }
}
