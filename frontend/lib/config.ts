/**
 * Global data source toggle for DealBay Frontend.
 * Defaults to true for standalone local demo mode.
 * Set NEXT_PUBLIC_USE_STATIC_DATA=false on Hostinger Web/Cloud Hosting to use live Node.js + Express + Prisma + MySQL 8 APIs.
 */
const envStaticFlag = (process.env.NEXT_PUBLIC_USE_STATIC_DATA || "").trim().toLowerCase();

export const USE_STATIC_DATA: boolean = envStaticFlag !== "false" && envStaticFlag !== "0";
