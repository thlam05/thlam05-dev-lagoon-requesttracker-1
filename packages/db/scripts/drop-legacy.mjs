// Drops scaffold tables nothing uses any more, before `drizzle-kit push` runs. Leaving them
// makes push see "table dropped + table created" and ask a rename question, which hangs a
// server with no TTY. Tables the app needs are never listed here.
import pg from "pg";

const LEGACY_TABLES = ["notes"];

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
  console.error(`drop-legacy: failed on legacy tables (${LEGACY_TABLES.join(", ")}): ${err.message}`);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
