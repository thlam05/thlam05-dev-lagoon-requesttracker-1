import { db } from "@scaffold/db";
import { auditLog, refCounters, requestHistory, requests, sessions, users } from "@scaffold/db/schema";
import { eq, sql } from "drizzle-orm";
import type { Store } from "./store";

export function createPgStore(): Store {
  return {
    async findUserByEmail(email) {
      const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      return row;
    },
    async findUserById(id) {
      const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
      return row;
    },
    async updateUser(id, patch) {
      await db.update(users).set(patch).where(eq(users.id, id));
    },
    async createSession(row) {
      await db.insert(sessions).values(row);
    },
    async getSession(sid) {
      const [row] = await db.select().from(sessions).where(eq(sessions.sid, sid)).limit(1);
      return row;
    },
    async touchSession(sid, expiresAt) {
      await db.update(sessions).set({ expiresAt }).where(eq(sessions.sid, sid));
    },
    async deleteSession(sid) {
      await db.delete(sessions).where(eq(sessions.sid, sid));
    },
    async addAudit(entry) {
      await db.insert(auditLog).values(entry);
    },
    async createRequest(input, year) {
      return db.transaction(async (tx) => {
        // The upsert takes a row lock, so concurrent submissions get distinct, increasing numbers.
        const [counter] = await tx
          .insert(refCounters)
          .values({ year, last: 1 })
          .onConflictDoUpdate({ target: refCounters.year, set: { last: sql`${refCounters.last} + 1` } })
          .returning({ last: refCounters.last });
        const reference = `IR-${year}-${String(counter!.last).padStart(5, "0")}`;
        const [row] = await tx.insert(requests).values({ ...input, reference, status: "new" }).returning({ id: requests.id });
        await tx.insert(requestHistory).values({ requestId: row!.id, fromStatus: null, toStatus: "new" });
        return { reference };
      });
    },
    async findRequestByReference(reference) {
      const [row] = await db.select().from(requests).where(eq(requests.reference, reference)).limit(1);
      return row;
    },
  };
}
