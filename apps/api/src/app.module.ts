import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";

import { AccountModule } from "./account/account.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { isUnattributedProxyRead } from "./common/trusted-proxy.js";

// Dynamic, not static: `@nestjs/throttler`'s CJS dist requires the fully-ESM
// `@nestjs/common` package — under plain Node this works fine (verified live),
// but ts-jest's `--experimental-vm-modules` test harness hits Node's
// "Cannot require() ES Module ... in a cycle" restriction on a *static*
// import of this package specifically. A top-level dynamic import (same
// pattern as main.ts's own `await import("./app.module.js")`) sidesteps it.
const { ThrottlerGuard, ThrottlerModule } = await import("@nestjs/throttler");
import { CartModule } from "./cart/cart.module.js";
import { FavoritesModule } from "./favorites/favorites.module.js";
import { HealthModule } from "./health/health.module.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { OrdersModule } from "./orders/orders.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { StorageModule } from "./storage/storage.module.js";
import { AdminModule } from "./admin/admin.module.js";
import { ShopsModule } from "./shops/shops.module.js";
import { CatalogModule } from "./catalog/catalog.module.js";
import { MerchantModule } from "./merchant/merchant.module.js";
import { ContactModule } from "./contact/contact.module.js";
import { WaitlistModule } from "./waitlist/waitlist.module.js";
import { NewsletterModule } from "./newsletter/newsletter.module.js";
import { PaymentsModule } from "./payments/payments.module.js";
import { PushModule } from "./push/push.module.js";
import { RecipesModule } from "./recipes/recipes.module.js";
import { ReviewsModule } from "./reviews/reviews.module.js";
import { HomePromosModule } from "./home-promos/home-promos.module.js";
import { PlatformModule } from "./platform/platform.module.js";
import { ZonesModule } from "./zones/zones.module.js";

@Module({
  imports: [
    // Generous global default (also covers /health); auth's sensitive routes
    // override it with a stricter per-route `@Throttle()` — see auth.controller.ts.
    // Behind the web server, limits are per customer IP (see trusted-proxy.ts).
    ThrottlerModule.forRoot({ throttlers: [{ name: "default", ttl: 60_000, limit: 100 }], skipIf: isUnattributedProxyRead }),
    PrismaModule,
    StorageModule,
    AdminModule,
    HealthModule,
    AuthModule,
    CartModule,
    OrdersModule,
    FavoritesModule,
    NotificationsModule,
    AccountModule,
    ShopsModule,
    CatalogModule,
    MerchantModule,
    ContactModule,
    WaitlistModule,
    NewsletterModule,
    HomePromosModule,
    PlatformModule,
    ZonesModule,
    PaymentsModule,
    ReviewsModule,
    RecipesModule,
    PushModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
