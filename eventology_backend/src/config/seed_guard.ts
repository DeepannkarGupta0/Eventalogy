/**
 * Master data seeding is only safe on a developer machine or in automated tests.
 * Any deployed environment (production, staging, preview, or unset NODE_ENV)
 * is denied. Callers should return HTTP 403 with code SEED_DISABLED.
 */
export function isMasterSeedAllowed(env: string | undefined): boolean {
  return env === "test" || env === "development";
}
