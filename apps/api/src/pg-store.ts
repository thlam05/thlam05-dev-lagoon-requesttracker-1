import { db } from "@scaffold/db";
import { auditLog, sessions, users } from "@scaffold/db/schema";
import { eq } from "drizzle-orm";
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
  };
}
