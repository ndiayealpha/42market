// Package entry point consumed by apps/worker, which imports AppModule into
// its own NestJS standalone application context (see apps/worker/src/worker.module.ts).
export { AppModule } from "./app.module.js";
// The order-expiry sweep's logic lives with the rest of the order lifecycle;
// apps/worker only schedules it.
export { OrdersModule } from "./orders/orders.module.js";
export { OrderLifecycleService } from "./orders/order-lifecycle.js";
