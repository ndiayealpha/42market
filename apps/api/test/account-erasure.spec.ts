import { AccountDeletionService, anonymizedEmail } from "../src/account/account-deletion.service.js";
import type { MailerService } from "../src/auth/mailer.service.js";
import type { PasswordService } from "../src/auth/password.service.js";
import type { PaymentsService } from "../src/payments/payments.service.js";
import type { PrismaService } from "../src/prisma/prisma.service.js";

/** A recorded Prisma call argument, read loosely by the assertions. */
interface Loose {
  [key: string]: Loose;
}

const target = {
  id: "u1",
  email: "awa@example.fr",
  firstName: "Awa",
  role: "CUSTOMER",
  deletedAt: null as Date | null,
  emailVerified: true,
  hasPassword: true,
  passwordHash: "hash",
  phoneNumber: "06 12 34 56 78" as string | null,
};

function setup(options: { user?: Partial<typeof target> | null; ownsShop?: boolean; startedOrder?: boolean } = {}) {
  const user = options.user === null ? null : { ...target, ...options.user };
  const calls: Array<{ op: string; args: Loose }> = [];
  const model = (name: string) =>
    new Proxy({} as Record<string, unknown>, {
      get: (_, method: string) => async (args: Loose) => {
        calls.push({ op: `${name}.${method}`, args });
        return { count: 1 };
      },
    });
  const tx = new Proxy({} as Record<string, unknown>, { get: (_, name: string) => model(name) });
  const db = {
    user: { findUnique: async () => user },
    shopMember: { findFirst: async () => (options.ownsShop ? { shop: { name: "Soleil" } } : null) },
    order: { findFirst: async () => (options.startedOrder ? { reference: "42M-1", storeName: "Soleil" } : null), findMany: async () => [] },
    $transaction: async (run: (client: unknown) => Promise<void>) => run(tx),
  };
  const emails: unknown[][] = [];
  const sendAccountDeletedEmail = async (...args: unknown[]) => void emails.push(args);
  const service = new AccountDeletionService(
    { client: db } as unknown as PrismaService,
    { hash: async () => "unusable", verify: async () => true } as unknown as PasswordService,
    { sendAccountDeletedEmail } as unknown as MailerService,
    { releaseHold: async () => {} } as unknown as PaymentsService
  );
  const find = (op: string) => calls.find((call) => call.op === op)?.args as Loose;
  return { service, calls, find, emails };
}

const asAdmin = { actor: { type: "ADMIN" as const, adminId: "admin1" } };

describe("eraseAccount by the team", () => {
  it.each([
    ["USER_NOT_FOUND", { user: null }],
    ["CANNOT_DELETE_SELF", { user: { id: "admin1", role: "ADMIN" } }],
    ["CANNOT_DELETE_ADMIN", { user: { role: "ADMIN" } }],
    ["ACCOUNT_ALREADY_DELETED", { user: { deletedAt: new Date() } }],
    ["ACCOUNT_OWNS_SHOP", { ownsShop: true }],
    ["ACCOUNT_HAS_OPEN_ORDER", { startedOrder: true }],
  ])("refuses with %s and writes nothing", async (code, options) => {
    const { service, calls, emails } = setup(options);
    await expect(service.eraseAccount("u1", asAdmin)).rejects.toMatchObject({ response: { code } });
    expect(calls).toEqual([]);
    expect(emails).toEqual([]);
  });

  it("anonymizes the account and erases what was left under its e-mail", async () => {
    const { service, find, emails } = setup({ user: { emailVerified: false } });
    await service.eraseAccount("u1", asAdmin);

    expect(find("user.update").data).toMatchObject({ email: anonymizedEmail("u1"), phoneNumber: null, isActive: false });
    expect(find("recipeReview.deleteMany").where).toEqual({ userId: "u1" });
    for (const op of ["newsletterSubscriber.deleteMany", "waitlistEntry.deleteMany", "shopInvitation.deleteMany"]) {
      expect(find(op).where.email).toEqual({ equals: "awa@example.fr", mode: "insensitive" });
    }
    expect(find("storeRecommendation.updateMany").data).toMatchObject({ email: null });
    // Contact messages only carry an unverified phone: never matched automatically.
    expect(find("contactRequest.deleteMany")).toBeUndefined();
    expect(find("order.deleteMany")).toBeUndefined();
    expect(emails).toEqual([["awa@example.fr", "Awa"]]);
  });
});

describe("deleteAccount by the person", () => {
  it("leaves e-mail-matched records alone while the address is unverified", async () => {
    const { service, find } = setup({ user: { emailVerified: false } });
    await service.deleteAccount("u1", "secret");
    expect(find("user.update")).toBeDefined();
    expect(find("newsletterSubscriber.deleteMany")).toBeUndefined();
    expect(find("waitlistEntry.deleteMany")).toBeUndefined();
  });
});
