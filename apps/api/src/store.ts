import type { requests, users } from "@scaffold/db/schema";
import type { AuditAction, RequestStatus } from "@scaffold/shared";

export type UserRow = typeof users.$inferSelect;
export type RequestRow = typeof requests.$inferSelect;
export type NewRequest = Pick<RequestRow, "name" | "email" | "subject" | "description">;
export type UserPatch = Partial<Omit<UserRow, "id" | "createdAt">>;

export type NewUser = Pick<UserRow, "name" | "email" | "passwordHash" | "role" | "mustChangePassword">;

export type RequestPatch = Partial<Pick<RequestRow, "status" | "response" | "responseVisible" | "closingReason">>;

export interface RequestQuery {
  q: string;
  status?: RequestStatus;
  page: number;
  pageSize: number;
}

export interface HistoryEntry {
  fromStatus: string | null;
  toStatus: string;
  officerId: number | null;
  officerName: string | null;
  at: Date;
}

export interface TransitionWrite {
  requestId: number;
  patch: RequestPatch;
  history: { fromStatus: string; toStatus: string; officerId: number };
  audits: AuditEntry[];
}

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
  listUsersByRole(role: UserRow["role"]): Promise<UserRow[]>;
  createUser(row: NewUser): Promise<UserRow>;
  countRequestsByStatus(): Promise<Partial<Record<RequestStatus, number>>>;
  updateUser(id: number, patch: UserPatch): Promise<void>;
  createSession(row: SessionRow): Promise<void>;
  getSession(sid: string): Promise<SessionRow | undefined>;
  touchSession(sid: string, expiresAt: Date): Promise<void>;
  deleteSession(sid: string): Promise<void>;
  addAudit(entry: AuditEntry): Promise<void>;
  /** Newest first. `q` is a case-insensitive partial match on reference, name, email and subject. */
  listRequests(query: RequestQuery): Promise<{ items: RequestRow[]; total: number }>;
  listHistory(requestId: number): Promise<HistoryEntry[]>;
  /** Updates the request, writes its history row and audit rows together. */
  applyTransition(write: TransitionWrite): Promise<void>;
  /** Inserts a request with status 'new' and its first history row, taking the next IR-YYYY-NNNNN number atomically. */
  createRequest(input: NewRequest, year: number): Promise<{ reference: string }>;
  findRequestByReference(reference: string): Promise<RequestRow | undefined>;
}
