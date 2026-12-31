import { PrismaClient } from "@prisma/client";

// Ensure BigInt primary keys serialize cleanly as JSON numbers (matching Django int IDs)
(BigInt.prototype as unknown as { toJSON: () => number | string }).toJSON = function () {
  const n = Number(this);
  return Number.isSafeInteger(n) ? n : this.toString();
};

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
