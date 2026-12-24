import { db } from "@scaffold/db";
import { auditLog, refCounters, requestHistory, requests, sessions, users } from "@scaffold/db/schema";
import { runSeed } from "@scaffold/db/seed";
import { hashPassword } from "@scaffold/db/password";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPgStore, escapeLike } from "./pg-store";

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

  const requesterEmail = "pg-store-requester@example.com";
  const createdEmail = "pg-store-created@example.com";
  const testYear = 1999;

  afterAll(async () => {
    const mine = await db.select({ id: requests.id }).from(requests).where(eq(requests.email, requesterEmail));
    const ids = mine.map((r) => r.id);
    if (ids.length > 0) {
      await db.delete(requestHistory).where(inArray(requestHistory.requestId, ids));
      await db.delete(requests).where(inArray(requests.id, ids));
    }
    await db.delete(refCounters).where(eq(refCounters.year, testYear));
    await db.delete(users).where(eq(users.email, createdEmail));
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

  it("escapes LIKE wildcards", () => {
    expect(escapeLike("50%_a\\b")).toBe("50\\%\\_a\\\\b");
  });

  it("creates and lists users by role and counts requests by status", async () => {
    const created = await store.createUser({
      name: "Pg Created",
      email: createdEmail,
      passwordHash: "x",
      role: "officer",
      mustChangePassword: true,
    });
    expect(created.mustChangePassword).toBe(true);
    const officers = await store.listUsersByRole("officer");
    expect(officers.map((u) => u.email)).toContain(createdEmail);
    expect(typeof (await store.countRequestsByStatus())).toBe("object");
  });

  it("creates requests with increasing references, history, search and transitions", async () => {
    const input = { name: "Pg Requester", email: requesterEmail, subject: "Pg 50% subject", description: "Pg description" };
    const first = await store.createRequest(input, testYear);
    const second = await store.createRequest({ ...input, subject: "Pg other subject" }, testYear);
    expect(first.reference).toBe("IR-1999-00001");
    expect(second.reference).toBe("IR-1999-00002");

    const row = await store.findRequestByReference(first.reference);
    expect(row?.status).toBe("new");
    expect(await store.findRequestByReference("IR-1999-99999")).toBeUndefined();

    const initial = await store.listHistory(row!.id);
    expect(initial).toHaveLength(1);
    expect(initial[0]).toMatchObject({ fromStatus: null, toStatus: "new", officerId: null, officerName: null });

    const byText = await store.listRequests({ q: "50%", page: 1, pageSize: 10 });
    expect(byText.items.map((r) => r.reference)).toContain(first.reference);
    expect(byText.items.map((r) => r.reference)).not.toContain(second.reference);

    const paged = await store.listRequests({ q: requesterEmail, page: 2, pageSize: 1 });
    expect(paged.total).toBe(2);
    expect(paged.items).toHaveLength(1);

    await store.applyTransition({
      requestId: row!.id,
      patch: { status: "in_progress" },
      history: { fromStatus: "new", toStatus: "in_progress", officerId: id },
      audits: [{ action: "sign_in", accountId: id, target: `request:${first.reference}` }],
    });
    expect((await store.findRequestByReference(first.reference))?.status).toBe("in_progress");
    const history = await store.listHistory(row!.id);
    expect(history[0]).toMatchObject({ toStatus: "in_progress", officerId: id, officerName: "Pg Test" });

    const filtered = await store.listRequests({ q: requesterEmail, status: "in_progress", page: 1, pageSize: 10 });
    expect(filtered.items.map((r) => r.reference)).toEqual([first.reference]);
    const closed = await store.listRequests({ q: "", status: "closed", page: 1, pageSize: 10 });
    expect(closed.items.every((r) => r.status === "closed")).toBe(true);
  });

  it("seeds accounts idempotently and skips without a password", async () => {
    const log = { info: () => {}, warn: () => {} };
    expect(await runSeed({}, log)).toEqual({ accounts: 0, demo: 0 });
    await runSeed({ PASSWORD_SEED: "a long enough seed password" }, log);
    const again = await runSeed({ PASSWORD_SEED: "a long enough seed password" }, log);
    expect(again.accounts).toBe(0);
  });
});
