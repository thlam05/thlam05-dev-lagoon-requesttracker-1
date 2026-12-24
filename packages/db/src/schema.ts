import { boolean, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

// Synced with `npm run db:push`; there are no migration files.

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["officer", "administrator"] }).notNull(),
  active: boolean("active").notNull().default(true),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const requests = pgTable("requests", {
  id: serial("id").primaryKey(),
  reference: text("reference").notNull().unique(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  subject: text("subject").notNull(),
  description: text("description").notNull(),
  status: text("status", { enum: ["new", "in_progress", "answered", "closed"] })
    .notNull()
    .default("new"),
  response: text("response"),
  responseVisible: boolean("response_visible").notNull().default(false),
  closingReason: text("closing_reason", {
    enum: ["Duplicate", "Not an information request", "Withdrawn by requester", "Other"],
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const requestHistory = pgTable("request_history", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id")
    .notNull()
    .references(() => requests.id),
  fromStatus: text("from_status"),
  toStatus: text("to_status").notNull(),
  officerId: integer("officer_id").references(() => users.id),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  accountId: integer("account_id"),
  action: text("action", {
    enum: [
      "sign_in",
      "sign_in_failed",
      "status_change",
      "response_saved",
      "account_created",
      "account_changed",
      "account_deactivated",
    ],
  }).notNull(),
  target: text("target"),
});

// Per-year reference counter: `last` only ever goes up, so a reference is never reused.
export const refCounters = pgTable("ref_counters", {
  year: integer("year").primaryKey(),
  last: integer("last").notNull().default(0),
});

export const sessions = pgTable("sessions", {
  sid: text("sid").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  csrfToken: text("csrf_token").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
