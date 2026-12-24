import { runSeed } from "@scaffold/db/seed";
import pino from "pino";
import { createApp } from "./app";

const logger = pino();
const port = Number(process.env.PORT ?? 5000);

async function main() {
  if (process.env.DATABASE_URL) {
    try {
      await runSeed(process.env, logger);
    } catch (err) {
      logger.warn(`seed failed: ${err instanceof Error ? err.message : "unknown error"}`);
    }
  }
  createApp().listen(port, () => {
    logger.info(`API listening on http://localhost:${port}`);
  });
}

void main();
