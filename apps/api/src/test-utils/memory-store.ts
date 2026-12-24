import { hashPassword } from "@scaffold/db/password";
import type { AuditEntry, RequestRow, SessionRow, Store, UserRow } from "../store";

export interface MemoryStore extends Store {
  users: UserRow[];
  sessions: Map<string, SessionRow>;
  audits: AuditEntry[];
  requests: RequestRow[];
}

export const TEST_PASSWORD = "correct horse battery";

export async function makeUser(over: Partial<UserRow> = {}): Promise<UserRow> {
  return {
    id: 1,
    name: "Test Officer",
    email: "officer@example.com",
    passwordHash: await hashPassword(TEST_PASSWORD),
    role: "officer",
    active: true,
    mustChangePassword: false,
    failedAttempts: 0,
    lockedUntil: null,
    createdAt: new Date(),
    ...over,
  };
}

export function createMemoryStore(initial: UserRow[] = []): MemoryStore {
  const users = [...initial];
  const sessions = new Map<string, SessionRow>();
  const audits: AuditEntry[] = [];
  const requests: RequestRow[] = [];
  const counters = new Map<number, number>();
  return {
    users,
    sessions,
    audits,
    requests,
    async findUserByEmail(email) {
      return users.find((u) => u.email === email);
    },
    async findUserById(id) {
      return users.find((u) => u.id === id);
    },
    async updateUser(id, patch) {
      const user = users.find((u) => u.id === id);
      if (user) Object.assign(user, patch);
    },
    async createSession(row) {
      sessions.set(row.sid, { ...row });
    },
    async getSession(sid) {
      return sessions.get(sid);
    },
    async touchSession(sid, expiresAt) {
      const row = sessions.get(sid);
      if (row) row.expiresAt = expiresAt;
    },
    async deleteSession(sid) {
      sessions.delete(sid);
    },
    async addAudit(entry) {
      audits.push(entry);
    },
    async createRequest(input, year) {
      const next = (counters.get(year) ?? 0) + 1;
      counters.set(year, next);
      const reference = `IR-${year}-${String(next).padStart(5, "0")}`;
      const now = new Date();
      requests.push({
        id: requests.length + 1,
        reference,
        ...input,
        status: "new",
        response: null,
        responseVisible: false,
        closingReason: null,
        createdAt: now,
        updatedAt: now,
      });
      return { reference };
    },
    async findRequestByReference(reference) {
      return requests.find((r) => r.reference === reference);
    },
  };
}
