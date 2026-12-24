import { sql } from "drizzle-orm";
import { db } from "./index";
import { hashPassword } from "./password";
import { requestHistory, requests, users } from "./schema";

export const MIN_SEED_PASSWORD = 12;

export const SEED_ACCOUNTS = [
  { name: "Olivia Officer", email: "officer@example.com", role: "officer" },
  { name: "Adam Administrator", email: "administrator@example.com", role: "administrator" },
] as const;

type Logger = { info: (msg: string) => void; warn: (msg: string) => void };

type DemoRequest = typeof requests.$inferInsert;

const STATUSES = ["new", "in_progress", "answered", "closed"] as const;
const REASONS = ["Duplicate", "Not an information request", "Withdrawn by requester", "Other"] as const;
const TOPICS = ["Water quality", "Road maintenance", "Council minutes", "Planning permits", "Waste collection"];

/** Pure generator for the optional SEED_DEMO_DATA sample set; `now` fixes the clock for tests. */
export function generateDemoRequests(count = 45, now = new Date()): DemoRequest[] {
  const year = now.getUTCFullYear();
  return Array.from({ length: count }, (_, i) => {
    const status = STATUSES[i % STATUSES.length]!;
    const createdAt = new Date(now.getTime() - (count - i) * 86_400_000);
    return {
      reference: `IR-${year}-${String(90000 + i + 1).padStart(5, "0")}`,
      name: `Sample Requester ${i + 1}`,
      email: `sample${i + 1}@example.com`,
      subject: `${TOPICS[i % TOPICS.length]} enquiry ${i + 1}`,
      description: `Sample information request number ${i + 1} about ${TOPICS[i % TOPICS.length]!.toLowerCase()}.`,
      status,
      response: status === "answered" || status === "closed" ? "Sample response." : null,
      responseVisible: status === "answered",
      closingReason: status === "closed" ? REASONS[i % REASONS.length]! : null,
      createdAt,
      updatedAt: createdAt,
    };
  });
}

/** Idempotent. Never throws for a missing or short PASSWORD_SEED: it skips and warns. */
export async function runSeed(
  env: Record<string, string | undefined> = process.env,
  log: Logger = console,
): Promise<{ accounts: number; demo: number }> {
  const result = { accounts: 0, demo: 0 };
  const password = env.PASSWORD_SEED;
  if (!password || password.length < MIN_SEED_PASSWORD) {
    log.warn(`PASSWORD_SEED is unset or shorter than ${MIN_SEED_PASSWORD} characters: skipping account seed`);
  } else {
    const passwordHash = await hashPassword(password);
    for (const account of SEED_ACCOUNTS) {
      const inserted = await db
        .insert(users)
        .values({ ...account, passwordHash })
        .onConflictDoNothing({ target: users.email })
        .returning({ id: users.id });
      result.accounts += inserted.length;
    }
    log.info(`seed: ${result.accounts} account(s) created`);
  }

  if (env.SEED_DEMO_DATA === "1") {
    const [{ n } = { n: 0 }] = await db.select({ n: sql<number>`count(*)::int` }).from(requests);
    if (n === 0) {
      const rows = generateDemoRequests();
      const inserted = await db.insert(requests).values(rows).returning({ id: requests.id, status: requests.status });
      await db
        .insert(requestHistory)
        .values(inserted.map((r) => ({ requestId: r.id, fromStatus: null, toStatus: r.status })));
      result.demo = inserted.length;
      log.info(`seed: ${result.demo} demo request(s) loaded`);
    }
  }
  return result;
}
