import { isMasterSeedAllowed } from "../config/seed_guard";

describe("Master data seed guard", () => {
  it("blocks deployed environments, staging, and unset NODE_ENV", () => {
    for (const env of ["production", "staging", "preview", "", undefined]) {
      expect(isMasterSeedAllowed(env)).toBe(false);
    }
  });

  it("allows only explicit local development and test environments", () => {
    expect(isMasterSeedAllowed("development")).toBe(true);
    expect(isMasterSeedAllowed("test")).toBe(true);
  });
});
