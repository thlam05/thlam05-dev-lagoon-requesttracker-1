import { verifyPassword } from "@scaffold/db/password";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";
import { createMemoryStore, makeUser, TEST_PASSWORD } from "../test-utils/memory-store";

async function setup() {
  const store = createMemoryStore([
    await makeUser({ id: 1, role: "administrator", email: "admin@example.com", name: "Ada Admin" }),
    await makeUser({ id: 2, email: "officer@example.com", name: "Olivia Officer" }),
  ]);
  for (const status of ["new", "new", "answered", "closed"] as const) {
    store.requests.push({ id: store.requests.length + 1, reference: `IR-2026-0000${store.requests.length + 1}`, name: "Req", email: "r@example.com", subject: "Subject", description: "Description", status, response: null, responseVisible: false, closingReason: null, createdAt: new Date(), updatedAt: new Date() });
  }
  return { store, app: createApp(store) };
}

async function signIn(app: ReturnType<typeof createApp>, email: string) {
  const res = await request(app).post("/api/auth/login").send({ email, password: TEST_PASSWORD });
  const cookie = (res.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;
  return { cookie, csrf: res.body.csrfToken as string };
}

async function asAdmin() {
  const ctx = await setup();
  const session = await signIn(ctx.app, "admin@example.com");
  const send = (method: "post" | "patch", path: string, body?: object) =>
    request(ctx.app)[method](path).set("Cookie", session.cookie).set("X-CSRF-Token", session.csrf).send(body);
  return { ...ctx, ...session, send, get: (path: string) => request(ctx.app).get(path).set("Cookie", session.cookie) };
}

describe("access control", () => {
  it("refuses signed-out callers with 401", async () => {
    const { app } = await setup();
    expect((await request(app).get("/api/admin/dashboard")).status).toBe(401);
    expect((await request(app).get("/api/admin/officers")).status).toBe(401);
  });

  it("refuses officers with 403", async () => {
    const { app } = await setup();
    const { cookie, csrf } = await signIn(app, "officer@example.com");
    expect((await request(app).get("/api/admin/dashboard").set("Cookie", cookie)).status).toBe(403);
    const res = await request(app).post("/api/admin/officers").set("Cookie", cookie).set("X-CSRF-Token", csrf).send({});
    expect(res.status).toBe(403);
  });

  it("requires the CSRF token on mutations", async () => {
    const { app, cookie } = await asAdmin();
    const res = await request(app)
      .post("/api/admin/officers")
      .set("Cookie", cookie)
      .send({ name: "New Person", email: "n@example.com" });
    expect(res.status).toBe(403);
  });
});

describe("GET /api/admin/dashboard", () => {
  it("counts requests per status with a total", async () => {
    const { get } = await asAdmin();
    const res = await get("/api/admin/dashboard");
    expect(res.body).toEqual({ new: 2, in_progress: 0, answered: 1, closed: 1, total: 4 });
  });
});

describe("officers", () => {
  it("lists officers only, without password hashes", async () => {
    const { get } = await asAdmin();
    const res = await get("/api/admin/officers");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ id: 2, email: "officer@example.com", active: true });
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });

  it("creates an officer with a one-time temporary password and audits it", async () => {
    const { send, store } = await asAdmin();
    const res = await send("post", "/api/admin/officers", { name: "Nina New", email: "Nina@Example.com" });
    expect(res.status).toBe(201);
    expect(res.body.temporaryPassword.length).toBeGreaterThanOrEqual(16);
    expect(res.body.officer).toMatchObject({ email: "nina@example.com", mustChangePassword: true, active: true });
    const row = store.users.find((u) => u.email === "nina@example.com")!;
    expect(row.role).toBe("officer");
    expect(await verifyPassword(res.body.temporaryPassword, row.passwordHash)).toBe(true);
    expect(store.audits).toContainEqual({ action: "account_created", accountId: 1, target: `user:${row.id}` });
  });

  it("rejects invalid input and duplicate emails with field errors", async () => {
    const { send } = await asAdmin();
    const bad = await send("post", "/api/admin/officers", { name: "x", email: "nope" });
    expect(bad.status).toBe(422);
    expect(bad.body.errors.name).toBeTruthy();
    expect(bad.body.errors.email).toBeTruthy();
    const dup = await send("post", "/api/admin/officers", { name: "Other Person", email: "OFFICER@example.com" });
    expect(dup.status).toBe(422);
    expect(dup.body.errors.email).toMatch(/already exists/);
  });

  it("edits name and email, auditing the change", async () => {
    const { send, store } = await asAdmin();
    const res = await send("patch", "/api/admin/officers/2", { name: "Olivia Renamed", email: "olivia@example.com" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: "Olivia Renamed", email: "olivia@example.com" });
    expect(store.audits).toContainEqual({ action: "account_changed", accountId: 1, target: "user:2" });
  });

  it("allows an officer's own email and refuses another account's", async () => {
    const { send } = await asAdmin();
    expect((await send("patch", "/api/admin/officers/2", { email: "officer@example.com" })).status).toBe(200);
    const clash = await send("patch", "/api/admin/officers/2", { email: "admin@example.com" });
    expect(clash.status).toBe(422);
    expect(clash.body.errors.email).toBeTruthy();
    expect((await send("patch", "/api/admin/officers/2", { name: "" })).status).toBe(422);
  });

  it("answers 404 for unknown, non-numeric or non-officer ids", async () => {
    const { send } = await asAdmin();
    expect((await send("patch", "/api/admin/officers/99", {})).status).toBe(404);
    expect((await send("patch", "/api/admin/officers/abc", {})).status).toBe(404);
    expect((await send("patch", "/api/admin/officers/1", {})).status).toBe(404);
    expect((await send("post", "/api/admin/officers/99/reset-password")).status).toBe(404);
    expect((await send("post", "/api/admin/officers/99/deactivate")).status).toBe(404);
  });

  it("resets a password, forcing a change, and clears any lockout", async () => {
    const { send, store } = await asAdmin();
    store.users[1]!.failedAttempts = 3;
    const res = await send("post", "/api/admin/officers/2/reset-password");
    expect(res.status).toBe(200);
    expect(res.body.temporaryPassword.length).toBeGreaterThanOrEqual(16);
    const row = store.users[1]!;
    expect(row.mustChangePassword).toBe(true);
    expect(row.failedAttempts).toBe(0);
    expect(await verifyPassword(res.body.temporaryPassword, row.passwordHash)).toBe(true);
    expect(store.audits).toContainEqual({ action: "account_changed", accountId: 1, target: "user:2" });
  });

  it("deactivates an officer, who then cannot sign in", async () => {
    const { send, store, app } = await asAdmin();
    const res = await send("post", "/api/admin/officers/2/deactivate");
    expect(res.status).toBe(200);
    expect(res.body.active).toBe(false);
    expect(store.audits).toContainEqual({ action: "account_deactivated", accountId: 1, target: "user:2" });
    const login = await request(app).post("/api/auth/login").send({ email: "officer@example.com", password: TEST_PASSWORD });
    expect(login.status).toBe(401);
  });

  it("refuses to deactivate your own account", async () => {
    const { send, store } = await asAdmin();
    const res = await send("post", "/api/admin/officers/1/deactivate");
    expect(res.status).toBe(422);
    expect(store.users[0]!.active).toBe(true);
  });
});
