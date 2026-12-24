import { hashPassword } from "@scaffold/db/password";
import type { AuditEntry, HistoryEntry, RequestRow, SessionRow, Store, UserRow } from "../store";

export interface MemoryStore extends Store {
  users: UserRow[];
  sessions: Map<string, SessionRow>;
  audits: AuditEntry[];
  requests: RequestRow[];
  history: (HistoryEntry & { requestId: number })[];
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

export function makeRequest(over: Partial<RequestRow> = {}): RequestRow {
  return {
    id: 1,
    reference: "IR-2026-00001",
    name: "Rita Requester",
    email: "rita@example.com",
    subject: "Road repair records",
    description: "Please send the road repair records.",
    status: "new",
    response: null,
    responseVisible: false,
    closingReason: null,
    createdAt: new Date("2026-01-01T10:00:00Z"),
    updatedAt: new Date("2026-01-01T10:00:00Z"),
    ...over,
  };
}

export function createMemoryStore(initial: UserRow[] = [], initialRequests: RequestRow[] = []): MemoryStore {
  const users = [...initial];
  const sessions = new Map<string, SessionRow>();
  const audits: AuditEntry[] = [];
  const requests = [...initialRequests];
  const history: MemoryStore["history"] = [];
  const counters = new Map<number, number>();
  return {
    requests,
    history,
    users,
    sessions,
    audits,
    async findUserByEmail(email) {
      return users.find((u) => u.email === email);
    },
    async findUserById(id) {
      return users.find((u) => u.id === id);
    },
    async listUsersByRole(role) {
      return users.filter((u) => u.role === role);
    },
    async createUser(row) {
      const created = await makeUser({ ...row, id: Math.max(0, ...users.map((u) => u.id)) + 1 });
      users.push(created);
      return created;
    },
    async countRequestsByStatus() {
      const out: Record<string, number> = {};
      for (const r of requests) out[r.status] = (out[r.status] ?? 0) + 1;
      return out;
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
    async listRequests({ q, status, page, pageSize }) {
      const needle = q.toLowerCase();
      const matches = requests
        .filter((r) => !status || r.status === status)
        .filter((r) => !needle || [r.reference, r.name, r.email, r.subject].some((v) => v.toLowerCase().includes(needle)))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);
      return { items: matches.slice((page - 1) * pageSize, page * pageSize), total: matches.length };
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
    async listHistory(requestId) {
      return history
        .filter((h) => h.requestId === requestId)
        .map((h) => ({ ...h, officerName: users.find((u) => u.id === h.officerId)?.name ?? null }))
        .reverse();
    },
    async applyTransition({ requestId, patch, history: entry, audits: rows }) {
      const row = requests.find((r) => r.id === requestId);
      if (row) Object.assign(row, patch, { updatedAt: new Date() });
      history.push({ requestId, ...entry, at: new Date(), officerName: null });
      audits.push(...rows);
    },
  };
}
