import type { PrismaService } from "../../src/prisma/prisma.service.js";

export type RollbackTx = Parameters<Parameters<PrismaService["client"]["$transaction"]>[0]>[0];

class Rollback extends Error {}

/**
 * Runs `work` in a transaction that is ALWAYS rolled back — nothing it writes
 * survives, so it can run against the shared dev database.
 */
export async function rolledBack(prisma: PrismaService, work: (tx: RollbackTx) => Promise<void>): Promise<void> {
  await prisma.client
    .$transaction(async (tx) => {
      await work(tx);
      throw new Rollback();
    })
    .catch((error) => {
      if (!(error instanceof Rollback)) throw error;
    });
}

/** A statement that must fail (a CHECK, a foreign key): a savepoint keeps the transaction usable afterwards. */
export async function expectDbRejection(tx: RollbackTx, statement: () => Promise<unknown>, constraint: string): Promise<void> {
  await tx.$executeRawUnsafe("SAVEPOINT expected_failure");
  let message = "";
  try {
    await statement();
  } catch (error) {
    message = String((error as Error).message);
  }
  await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT expected_failure");
  expect(message).toContain(constraint);
}
