import { db } from "@scaffold/db";
import { auditLog, refCounters, requestHistory, requests, sessions, users } from "@scaffold/db/schema";
import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { Store } from "./store";

/** Escapes LIKE wildcards so a search for "50%" matches the literal text. */
export const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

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
    async listUsersByRole(role) {
      return db.select().from(users).where(eq(users.role, role)).orderBy(asc(users.name), asc(users.id));
    },
    async createUser(row) {
      const [created] = await db.insert(users).values(row).returning();
      return created!;
    },
    async countRequestsByStatus() {
      const rows = await db.select({ status: requests.status, n: count() }).from(requests).groupBy(requests.status);
      return Object.fromEntries(rows.map((r) => [r.status, r.n]));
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
    async listRequests({ q, status, page, pageSize }) {
      const pattern = `%${escapeLike(q)}%`;
      const search = q
        ? or(
            ilike(requests.reference, pattern),
            ilike(requests.name, pattern),
            ilike(requests.email, pattern),
            ilike(requests.subject, pattern),
          )
        : undefined;
      const where = and(search, status ? eq(requests.status, status) : undefined);
      const [{ total } = { total: 0 }] = await db.select({ total: count() }).from(requests).where(where);
      const items = await db
        .select()
        .from(requests)
        .where(where)
        .orderBy(desc(requests.createdAt), desc(requests.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize);
      return { items, total };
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
    async listHistory(requestId) {
      return db
        .select({
          fromStatus: requestHistory.fromStatus,
          toStatus: requestHistory.toStatus,
          officerId: requestHistory.officerId,
          officerName: users.name,
          at: requestHistory.at,
        })
        .from(requestHistory)
        .leftJoin(users, eq(users.id, requestHistory.officerId))
        .where(eq(requestHistory.requestId, requestId))
        .orderBy(desc(requestHistory.at), desc(requestHistory.id));
    },
    async applyTransition({ requestId, patch, history, audits }) {
      await db.transaction(async (tx) => {
        await tx
          .update(requests)
          .set({ ...patch, updatedAt: new Date() })
          .where(eq(requests.id, requestId));
        await tx.insert(requestHistory).values({ requestId, ...history });
        await tx.insert(auditLog).values(audits);
      });
    },
  };
}
