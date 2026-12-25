import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const logger = { info: vi.fn(), warn: vi.fn() };
const listen = vi.fn((_port: number, done?: () => void) => done?.());
const createApp = vi.fn(() => ({ listen }));
const runSeed = vi.fn();

async function boot() {
  vi.resetModules();
  vi.doMock("pino", () => ({ default: () => logger }));
  vi.doMock("./app", () => ({ createApp }));
  vi.doMock("@scaffold/db/seed", () => ({ runSeed }));
  await import("./index");
  await vi.waitFor(() => expect(listen).toHaveBeenCalled());
}

describe("server bootstrap", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("PORT", "");
    delete process.env.DATABASE_URL;
    delete process.env.PORT;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock("pino");
    vi.doUnmock("./app");
    vi.doUnmock("@scaffold/db/seed");
  });

  it("listens on port 5000 by default and skips seeding without DATABASE_URL", async () => {
    await boot();
    expect(runSeed).not.toHaveBeenCalled();
    expect(listen).toHaveBeenCalledWith(5000, expect.any(Function));
    expect(logger.info).toHaveBeenCalledWith("API listening on http://localhost:5000");
  });

  it("honours PORT", async () => {
    process.env.PORT = "6123";
    await boot();
    expect(listen).toHaveBeenCalledWith(6123, expect.any(Function));
    expect(logger.info).toHaveBeenCalledWith("API listening on http://localhost:6123");
  });

  it("seeds before listening when DATABASE_URL is set", async () => {
    process.env.DATABASE_URL = "postgres://example.invalid/db";
    runSeed.mockResolvedValueOnce({ accounts: 0, demo: 0 });
    await boot();
    expect(runSeed).toHaveBeenCalledWith(process.env, logger);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it("warns with the error message and still listens when seeding fails", async () => {
    process.env.DATABASE_URL = "postgres://example.invalid/db";
    runSeed.mockRejectedValueOnce(new Error("no schema"));
    await boot();
    expect(logger.warn).toHaveBeenCalledWith("seed failed: no schema");
    expect(listen).toHaveBeenCalled();
  });

  it("warns with a generic message when a non-error is thrown", async () => {
    process.env.DATABASE_URL = "postgres://example.invalid/db";
    runSeed.mockRejectedValueOnce("boom");
    await boot();
    expect(logger.warn).toHaveBeenCalledWith("seed failed: unknown error");
    expect(listen).toHaveBeenCalled();
  });
});
