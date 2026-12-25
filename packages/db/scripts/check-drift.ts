// Column drift on an existing table makes drizzle-kit ask a column-rename question, which hangs
// (or dies with "Interactive prompts require a TTY") when there is no terminal. Detect it first and
// fail with a message naming the table. Set DB_PUSH_RESET_DRIFTED=1 (beta only, data is disposable)
// to drop the drifted tables so push recreates them.
import pg from "pg";
import { schemaTables } from "./schema-tables";

const url = process.env.DATABASE_URL;
if (!url) {
  console.info("check-drift: no DATABASE_URL, nothing to do");
  process.exit(0);
}

const reset = process.env.DB_PUSH_RESET_DRIFTED === "1";
const client = new pg.Client({ connectionString: url });
let drifted = 0;
try {
  await client.connect();
  for (const table of schemaTables) {
    const { rows } = await client.query<{ column_name: string }>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2",
      [table.schema, table.name],
    );
    if (rows.length === 0) continue;
    const actual = rows.map((row) => row.column_name);
    const missing = table.columns.filter((column) => !actual.includes(column));
    const extra = actual.filter((column) => !table.columns.includes(column));
    if (missing.length === 0 && extra.length === 0) continue;
    const detail = `missing in DB: [${missing.join(", ")}], not in schema: [${extra.join(", ")}]`;
    if (reset) {
      await client.query(`DROP TABLE "${table.schema}"."${table.name}" CASCADE`);
      console.warn(`check-drift: dropped drifted table "${table.name}" (${detail})`);
    } else {
      drifted += 1;
      console.error(`check-drift: table "${table.name}" has drifted columns (${detail})`);
    }
  }
} catch (err) {
  console.error(`check-drift: failed: ${(err as Error).message}`);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}

if (drifted > 0) {
  console.error(
    "check-drift: push would ask an interactive rename question. Fix the table by hand, or on beta set DB_PUSH_RESET_DRIFTED=1 to drop and recreate it.",
  );
  process.exit(1);
}
