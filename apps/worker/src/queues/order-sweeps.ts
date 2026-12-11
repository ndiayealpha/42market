import type { Logger } from "@nestjs/common";
import type { OrderLifecycleService } from "@42markets/api";

type Sweeps = Pick<OrderLifecycleService, "remindUnaccepted" | "expireUnaccepted" | "sendPickupReminders" | "expireOverdue" | "expireUnpaid">;

/**
 * One tick: a second alert for new orders close to their acceptance deadline, new orders the shop didn't accept in time, reminders, then uncollected orders, then abandoned card
 * payments (normally cancelled by the Stripe webhook first). Each sweep runs
 * on its own — one failing must not keep the others from releasing stock;
 * the job still fails afterwards so the error shows up in BullMQ.
 */
export async function runSweeps(lifecycle: Sweeps, now: Date, logger: Pick<Logger, "error">) {
  const sweep = async (label: string, run: () => Promise<number>): Promise<number | null> => {
    try {
      return await run();
    } catch (error) {
      logger.error(`Sweep "${label}" failed: ${(error as Error).message}`);
      return null;
    }
  };
  const acceptReminders = await sweep("new orders still to accept", () => lifecycle.remindUnaccepted(now));
  const unaccepted = await sweep("orders not accepted in time", () => lifecycle.expireUnaccepted(now));
  const reminded = await sweep("pickup reminders", () => lifecycle.sendPickupReminders(now));
  const expired = await sweep("uncollected orders", () => lifecycle.expireOverdue(now));
  const unpaid = await sweep("unpaid card orders", () => lifecycle.expireUnpaid(now));
  const failed = [acceptReminders, unaccepted, reminded, expired, unpaid].filter((count) => count === null).length;
  if (failed > 0) throw new Error(`${failed} sweep(s) failed (see the errors above)`);
  return { acceptReminders, unaccepted, reminded, expired, unpaid };
}
