/**
 * Global data source toggle for DealBay Frontend.
 * Defaults to true so standalone static demonstration data renders on both localhost and Vercel
 * without requiring Django + Railway MySQL. Only explicit "false" or "0" disables static mode.
 */
const envStaticFlag = (process.env.NEXT_PUBLIC_USE_STATIC_DATA || "").trim().toLowerCase();

export const USE_STATIC_DATA: boolean = envStaticFlag !== "false" && envStaticFlag !== "0";
