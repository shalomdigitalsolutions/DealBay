/**
 * Global data source toggle for DealBay Frontend.
 * Set USE_STATIC_DATA = true (or NEXT_PUBLIC_USE_STATIC_DATA=true) for standalone
 * static demonstration mode without requiring the Django backend server.
 * Flip to false (or NEXT_PUBLIC_USE_STATIC_DATA=false) when connecting Django + Railway MySQL.
 */
export const USE_STATIC_DATA: boolean =
  process.env.NEXT_PUBLIC_USE_STATIC_DATA !== undefined
    ? process.env.NEXT_PUBLIC_USE_STATIC_DATA === "true"
    : true;
