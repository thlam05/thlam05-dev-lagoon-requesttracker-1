import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app";
import { createMemoryStore } from "./test-utils/memory-store";

describe("GET /api/health", () => {
  it("returns ok", async () => {
    const res = await request(createApp()).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});

describe("global rate limit", () => {
  const GLOBAL_LIMIT = 300;

  it("never limits public submissions", async () => {
    const app = createApp(createMemoryStore());
    for (let i = 0; i < GLOBAL_LIMIT + 5; i++) {
      const res = await request(app).post("/api/requests").send({});
      expect(res.status).toBe(422);
    }
  });

  it("still limits other routes", async () => {
    const app = createApp(createMemoryStore());
    for (let i = 0; i < GLOBAL_LIMIT; i++) {
      expect((await request(app).post("/api/status").send({})).status).toBe(404);
    }
    expect((await request(app).post("/api/status").send({})).status).toBe(429);
    expect((await request(app).get("/api/health")).status).toBe(200);
  });
});
