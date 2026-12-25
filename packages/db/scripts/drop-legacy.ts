// Drops scaffold tables nothing uses any more, before `drizzle-kit push` runs. Tables that
// schema.ts defines are never dropped here; every other table is hidden from push by
// `tablesFilter` in drizzle.config.ts, so unknown leftovers are left alone.
import pg from "pg";
import { schemaTableNames } from "./schema-tables";

const LEGACY_TABLES = ["notes"].filter((table) => !schemaTableNames.includes(table));

const url = process.env.DATABASE_URL;
if (!url) {
  console.info("drop-legacy: no DATABASE_URL, nothing to do");
  process.exit(0);
}

const client = new pg.Client({ connectionString: url });
try {
  await client.connect();
  for (const table of LEGACY_TABLES) {
    await client.query(`DROP TABLE IF EXISTS "${table}"`);
    console.info(`drop-legacy: ensured legacy table "${table}" is gone`);
  }
} catch (err) {
  console.error(`drop-legacy: failed on legacy tables (${LEGACY_TABLES.join(", ")}): ${(err as Error).message}`);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
