import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import * as schema from "../src/schema";

const isPgTable = (value: unknown): value is PgTable =>
  typeof value === "object" && value !== null && Symbol.for("drizzle:IsDrizzleTable") in value;

/** Every table exported from schema.ts, with its columns: the single source of truth for push. */
export const schemaTables = Object.values(schema)
  .filter(isPgTable)
  .map((table) => {
    const config = getTableConfig(table);
    return {
      schema: config.schema ?? "public",
      name: config.name,
      columns: config.columns.map((column) => column.name),
    };
  });

export const schemaTableNames = schemaTables.map((table) => table.name);
