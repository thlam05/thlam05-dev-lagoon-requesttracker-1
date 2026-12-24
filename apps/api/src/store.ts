import type { users } from "@scaffold/db/schema";
import type { AuditAction } from "@scaffold/shared";

export type UserRow = typeof users.$inferSelect;
export type UserPatch = Partial<Omit<UserRow, "id" | "email" | "createdAt">>;

export interface SessionRow {
  sid: string;
  userId: number;
  csrfToken: string;
  expiresAt: Date;
}

export interface AuditEntry {
  action: AuditAction;
  accountId: number | null;
  target: string | null;
}

/** Everything the auth layer needs from persistence; Postgres in production, in memory in tests. */
export interface Store {
  findUserByEmail(email: string): Promise<UserRow | undefined>;
  findUserById(id: number): Promise<UserRow | undefined>;
  updateUser(id: number, patch: UserPatch): Promise<void>;
  createSession(row: SessionRow): Promise<void>;
  getSession(sid: string): Promise<SessionRow | undefined>;
  touchSession(sid: string, expiresAt: Date): Promise<void>;
  deleteSession(sid: string): Promise<void>;
  addAudit(entry: AuditEntry): Promise<void>;
}
