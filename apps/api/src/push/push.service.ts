import { Inject, Injectable, Logger } from "@nestjs/common";
import type { PushConfigResponse, PushMessage, PushSubscriptionRequest } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { PrismaService } from "../prisma/prisma.service.js";
import { PUSH_CONFIG, PUSH_SENDER, type PushConfig, type PushSender } from "./push-sender.js";

/** A browser said this endpoint is gone (unsubscribed, expired, app uninstalled). */
function isGone(error: unknown): boolean {
  const status = (error as { statusCode?: number }).statusCode;
  return status === 404 || status === 410;
}

/**
 * Browser notifications. Off unless the server has VAPID keys; per user,
 * sent only when they turned "notifications navigateur" on
 * (`webPushEnabled`) and have at least one subscribed browser. Sending never
 * throws: a push is a bonus on top of the in-app notification.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PUSH_CONFIG) private readonly config: PushConfig,
    @Inject(PUSH_SENDER) private readonly sender: PushSender
  ) {}

  private get db() {
    return this.prisma.client;
  }

  get enabled(): boolean {
    return Boolean(this.config.publicKey && this.config.privateKey);
  }

  publicConfig(): PushConfigResponse {
    return { enabled: this.enabled, publicKey: this.enabled ? this.config.publicKey : null };
  }

  /** One row per browser: an endpoint seen again (same browser, maybe another account) moves to the current user. */
  async subscribe(userId: string, subscription: PushSubscriptionRequest, userAgent?: string): Promise<void> {
    const data = { userId, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth, userAgent: userAgent?.slice(0, 300) ?? null };
    await this.db.pushSubscription.upsert({
      where: { endpoint: subscription.endpoint },
      create: { id: createId(), endpoint: subscription.endpoint, ...data },
      update: data,
    });
  }

  /** Only the owner's row is removed — another account's endpoint is left alone. */
  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await this.db.pushSubscription.deleteMany({ where: { userId, endpoint } });
  }

  /** Sends `message` to every browser of each user who opted in. Never throws. */
  async notifyUsers(userIds: string[], message: PushMessage): Promise<number> {
    if (!this.enabled || userIds.length === 0) return 0;
    try {
      const subscriptions = await this.db.pushSubscription.findMany({
        where: { userId: { in: userIds }, user: { webPushEnabled: true, isActive: true, deletedAt: null } },
      });
      const payload = JSON.stringify(message);
      let delivered = 0;
      for (const subscription of subscriptions) {
        try {
          await this.sender.send({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, payload, this.config);
          delivered += 1;
          await this.db.pushSubscription.update({ where: { id: subscription.id }, data: { lastUsedAt: new Date() } });
        } catch (error) {
          if (isGone(error)) {
            await this.db.pushSubscription.deleteMany({ where: { id: subscription.id } });
          } else {
            this.logger.warn(`Push to subscription ${subscription.id} failed: ${(error as Error).message}`);
          }
        }
      }
      return delivered;
    } catch (error) {
      this.logger.warn(`Push not sent: ${(error as Error).message}`);
      return 0;
    }
  }

  async notifyUser(userId: string, message: PushMessage): Promise<number> {
    return this.notifyUsers([userId], message);
  }
}
