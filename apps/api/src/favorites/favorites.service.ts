import { Injectable } from "@nestjs/common";
import type { FavoriteKindDto } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { PrismaService } from "../prisma/prisma.service.js";

function toDbKind(kind: FavoriteKindDto): "PRODUCT" | "STORE" | "RECIPE" {
  return kind.toUpperCase() as "PRODUCT" | "STORE" | "RECIPE";
}

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  async getIds(userId: string, kind: FavoriteKindDto): Promise<string[]> {
    const favorites = await this.db.favorite.findMany({
      where: { userId, kind: toDbKind(kind) },
      select: { itemId: true },
    });
    return favorites.map((favorite) => favorite.itemId);
  }

  async add(userId: string, kind: FavoriteKindDto, itemId: string): Promise<void> {
    await this.db.favorite.upsert({
      where: { userId_kind_itemId: { userId, kind: toDbKind(kind), itemId } },
      create: { id: createId(), userId, kind: toDbKind(kind), itemId },
      update: {},
    });
  }

  async remove(userId: string, kind: FavoriteKindDto, itemId: string): Promise<void> {
    await this.db.favorite.deleteMany({ where: { userId, kind: toDbKind(kind), itemId } });
  }
}
