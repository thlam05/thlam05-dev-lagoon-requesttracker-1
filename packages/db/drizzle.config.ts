import { defineConfig } from "drizzle-kit";
import { schemaTableNames } from "./scripts/schema-tables";

export default defineConfig({
  schema: "./src/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  // Only the tables schema.ts defines take part in the diff, so foreign tables in the database
  // never turn into a "dropped + created" rename prompt.
  tablesFilter: schemaTableNames,
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
