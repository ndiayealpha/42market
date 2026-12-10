import { runSweeps } from "./order-sweeps.js";

describe("runSweeps", () => {
  const now = new Date("2026-12-05T10:00:00Z");

  it("runs every sweep even when an earlier one throws, then fails the job", async () => {
    const ran: string[] = [];
    const errors: string[] = [];
    const lifecycle = {
      remindUnaccepted: async () => {
        ran.push("accept-reminders");
        return 1;
      },
      expireUnaccepted: async () => {
        ran.push("unaccepted");
        return 0;
      },
      sendPickupReminders: async () => {
        ran.push("reminders");
        throw new Error("bad row");
      },
      expireOverdue: async () => {
        ran.push("expire");
        return 2;
      },
      expireUnpaid: async () => {
        ran.push("unpaid");
        return 1;
      },
    };

    await expect(runSweeps(lifecycle, now, { error: (message: string) => errors.push(message) })).rejects.toThrow("1 sweep(s) failed");
    expect(ran).toEqual(["accept-reminders", "unaccepted", "reminders", "expire", "unpaid"]);
    expect(errors).toEqual(['Sweep "pickup reminders" failed: bad row']);
  });

  it("returns the counts when all sweeps succeed", async () => {
    const lifecycle = { remindUnaccepted: async () => 4, expireUnaccepted: async () => 2, sendPickupReminders: async () => 3, expireOverdue: async () => 0, expireUnpaid: async () => 1 };
    await expect(runSweeps(lifecycle, now, { error: () => {} })).resolves.toEqual({ acceptReminders: 4, unaccepted: 2, reminded: 3, expired: 0, unpaid: 1 });
  });
});
