import { db } from "@scaffold/db";
import { auditLog, sessions, users } from "@scaffold/db/schema";
import { runSeed } from "@scaffold/db/seed";
import { hashPassword } from "@scaffold/db/password";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPgStore } from "./pg-store";

// Needs a Postgres with the schema pushed (`npm run db:push`). Skips cleanly when there is no
// DATABASE_URL or the database is unreachable or has no schema; the in-memory store covers the logic.
async function schemaReady(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  try {
    await db.select().from(users).limit(1);
    await db.select().from(sessions).limit(1);
    await db.select().from(auditLog).limit(1);
    return true;
  } catch {
    return false;
  }
}

describe.skipIf(!(await schemaReady()))("pg store", () => {
  const store = createPgStore();
  const email = "pg-store-test@example.com";
  let id = 0;

  beforeAll(async () => {
    const [row] = await db
      .insert(users)
      .values({ name: "Pg Test", email, passwordHash: await hashPassword("irrelevant password"), role: "officer" })
      .onConflictDoNothing()
      .returning({ id: users.id });
    id = row?.id ?? (await store.findUserByEmail(email))!.id;
  });

  afterAll(async () => {
    await db.delete(sessions).where(eq(sessions.userId, id));
    await db.delete(auditLog).where(eq(auditLog.accountId, id));
    await db.delete(users).where(eq(users.id, id));
  });

  it("finds and updates users", async () => {
    expect((await store.findUserByEmail(email))?.id).toBe(id);
    await store.updateUser(id, { failedAttempts: 3 });
    expect((await store.findUserById(id))?.failedAttempts).toBe(3);
    expect(await store.findUserByEmail("missing@example.com")).toBeUndefined();
  });

  it("creates, touches and deletes sessions", async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    await store.createSession({ sid: "pg-test-sid", userId: id, csrfToken: "t", expiresAt });
    const later = new Date(expiresAt.getTime() + 60_000);
    await store.touchSession("pg-test-sid", later);
    expect((await store.getSession("pg-test-sid"))?.expiresAt.getTime()).toBe(later.getTime());
    await store.deleteSession("pg-test-sid");
    expect(await store.getSession("pg-test-sid")).toBeUndefined();
  });

  it("writes audit rows", async () => {
    await store.addAudit({ action: "sign_in", accountId: id, target: `user:${id}` });
    const rows = await db.select().from(auditLog).where(eq(auditLog.accountId, id));
    expect(rows.map((r) => r.action)).toContain("sign_in");
  });

  it("seeds accounts idempotently and skips without a password", async () => {
    const log = { info: () => {}, warn: () => {} };
    expect(await runSeed({}, log)).toEqual({ accounts: 0, demo: 0 });
    await runSeed({ PASSWORD_SEED: "a long enough seed password" }, log);
    const again = await runSeed({ PASSWORD_SEED: "a long enough seed password" }, log);
    expect(again.accounts).toBe(0);
  });
});
