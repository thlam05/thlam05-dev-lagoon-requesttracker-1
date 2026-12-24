import { hashPassword, verifyPassword } from "@scaffold/db/password";
import { generateDemoRequests, runSeed } from "@scaffold/db/seed";
import { describe, expect, it, vi } from "vitest";

const quiet = () => ({ info: vi.fn(), warn: vi.fn() });

describe("runSeed without a usable PASSWORD_SEED", () => {
  it.each([undefined, "", "short"])("skips and warns for %j without touching the database", async (value) => {
    const log = quiet();
    const result = await runSeed({ PASSWORD_SEED: value }, log);
    expect(result).toEqual({ accounts: 0, demo: 0 });
    expect(log.warn).toHaveBeenCalledOnce();
  });
});

describe("generateDemoRequests", () => {
  it("makes 45 unique, valid-looking requests", () => {
    const rows = generateDemoRequests(45, new Date("2026-06-01T00:00:00Z"));
    expect(rows).toHaveLength(45);
    expect(new Set(rows.map((r) => r.reference)).size).toBe(45);
    expect(rows[0]!.reference).toMatch(/^IR-2026-\d{5}$/);
    for (const r of rows.filter((x) => x.status === "closed")) expect(r.closingReason).toBeTruthy();
    for (const r of rows.filter((x) => x.status !== "closed")) expect(r.closingReason).toBeNull();
  });

  it("defaults to 45 rows", () => {
    expect(generateDemoRequests()).toHaveLength(45);
  });
});

describe("password hashing", () => {
  it("verifies the right password and rejects others", async () => {
    const hash = await hashPassword("a long enough password");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("a long enough password", hash)).toBe(true);
    expect(await verifyPassword("another password!!", hash)).toBe(false);
  });

  it("rejects malformed hashes", async () => {
    expect(await verifyPassword("x", "plain")).toBe(false);
    expect(await verifyPassword("x", "scrypt$1$aa$bb")).toBe(false);
  });
});
