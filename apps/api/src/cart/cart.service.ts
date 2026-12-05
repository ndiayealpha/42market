import { Injectable } from "@nestjs/common";
import type { CartLineDto, CartResponse, ReplaceCartRequest } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { PrismaService } from "../prisma/prisma.service.js";

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  async get(userId: string): Promise<CartResponse> {
    const cart = await this.db.cart.findUnique({ where: { userId } });
    if (!cart) {
      return { storeSlug: null, storeName: null, lines: [] };
    }
    return { storeSlug: cart.storeSlug, storeName: cart.storeName, lines: cart.lines as unknown as CartLineDto[] };
  }

  async replace(userId: string, input: ReplaceCartRequest): Promise<CartResponse> {
    await this.db.cart.upsert({
      where: { userId },
      create: { id: createId(), userId, storeSlug: input.storeSlug, storeName: input.storeName, lines: input.lines },
      update: { storeSlug: input.storeSlug, storeName: input.storeName, lines: input.lines },
    });
    return input;
  }

  async clear(userId: string): Promise<void> {
    await this.db.cart.upsert({
      where: { userId },
      create: { id: createId(), userId, storeSlug: null, storeName: null, lines: [] },
      update: { storeSlug: null, storeName: null, lines: [] },
    });
  }
}
