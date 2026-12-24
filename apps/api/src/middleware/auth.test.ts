import cookieParser from "cookie-parser";
import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createMemoryStore, makeUser } from "../test-utils/memory-store";
import { csrfMatches, loadSession, requireRole } from "./auth";

async function build() {
  const store = createMemoryStore([
    await makeUser({ id: 1, role: "officer" }),
    await makeUser({ id: 2, email: "administrator@example.com", role: "administrator" }),
  ]);
  for (const [sid, userId] of [["officer-sid", 1], ["admin-sid", 2]] as const) {
    await store.createSession({ sid, userId, csrfToken: `csrf-${sid}`, expiresAt: new Date(Date.now() + 60_000) });
  }
  const app = express();
  app.use(cookieParser());
  app.use(loadSession(store));
  app.get("/admin", requireRole("administrator"), (_req, res) => void res.json({ ok: true }));
  app.post("/admin", requireRole("administrator"), (_req, res) => void res.json({ ok: true }));
  app.get("/any", requireRole(), (_req, res) => void res.json({ ok: true }));
  return app;
}

describe("requireRole", () => {
  it("401 when signed out", async () => {
    expect((await request(await build()).get("/admin")).status).toBe(401);
  });

  it("403 for the wrong role, 200 for the right one", async () => {
    const app = await build();
    expect((await request(app).get("/admin").set("Cookie", "sid=officer-sid")).status).toBe(403);
    expect((await request(app).get("/admin").set("Cookie", "sid=admin-sid")).status).toBe(200);
    expect((await request(app).get("/any").set("Cookie", "sid=officer-sid")).status).toBe(200);
  });

  it("requires the CSRF header on mutating calls", async () => {
    const app = await build();
    expect((await request(app).post("/admin").set("Cookie", "sid=admin-sid")).status).toBe(403);
    const ok = await request(app).post("/admin").set("Cookie", "sid=admin-sid").set("x-csrf-token", "csrf-admin-sid");
    expect(ok.status).toBe(200);
  });
});

describe("csrfMatches", () => {
  it("compares tokens exactly", () => {
    expect(csrfMatches("abc", "abc")).toBe(true);
    expect(csrfMatches("abc", "abd")).toBe(false);
    expect(csrfMatches("abc", "abcd")).toBe(false);
    expect(csrfMatches("abc", undefined)).toBe(false);
  });
});
