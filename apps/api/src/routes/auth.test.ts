import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";
import { IDLE_TIMEOUT_MS } from "../middleware/auth";
import { createMemoryStore, makeUser, TEST_PASSWORD } from "../test-utils/memory-store";

async function setup(over = {}) {
  const store = createMemoryStore([await makeUser(over)]);
  return { store, app: createApp(store) };
}

async function signIn(app: ReturnType<typeof createApp>) {
  const res = await request(app).post("/api/auth/login").send({ email: "officer@example.com", password: TEST_PASSWORD });
  const cookie = (res.headers["set-cookie"] as unknown as string[] | undefined)?.[0]?.split(";")[0] ?? "";
  return { res, cookie, csrf: res.body.csrfToken as string };
}

describe("POST /api/auth/login", () => {
  it("signs in, sets a hardened cookie, and audits", async () => {
    const { app, store } = await setup();
    const { res } = await signIn(app);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ role: "officer", mustChangePassword: false });
    const cookie = (res.headers["set-cookie"] as unknown as string[])[0]!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(store.audits.map((a) => a.action)).toEqual(["sign_in"]);
  });

  it("lowercases the email", async () => {
    const { app } = await setup();
    const res = await request(app).post("/api/auth/login").send({ email: "Officer@Example.com", password: TEST_PASSWORD });
    expect(res.status).toBe(200);
  });

  it("returns 422 field errors for a malformed body", async () => {
    const { app } = await setup();
    const res = await request(app).post("/api/auth/login").send({ email: "nope" });
    expect(res.status).toBe(422);
    expect(res.body.errors.email).toBeTruthy();
    expect(res.body.errors.password).toBeTruthy();
  });

  it("refuses a wrong password and an unknown email, auditing both", async () => {
    const { app, store } = await setup();
    const wrong = await request(app).post("/api/auth/login").send({ email: "officer@example.com", password: "wrong" });
    const unknown = await request(app).post("/api/auth/login").send({ email: "nobody@example.com", password: "wrong" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(store.audits).toEqual([
      { action: "sign_in_failed", accountId: 1, target: "user:1" },
      { action: "sign_in_failed", accountId: null, target: null },
    ]);
  });

  it("locks after 5 failures and refuses even the correct password", async () => {
    const { app, store } = await setup();
    for (let i = 0; i < 5; i++) {
      const res = await request(app).post("/api/auth/login").send({ email: "officer@example.com", password: "wrong" });
      expect(res.status).toBe(401);
    }
    const locked = await request(app).post("/api/auth/login").send({ email: "officer@example.com", password: TEST_PASSWORD });
    expect(locked.status).toBe(429);
    expect(store.users[0]!.lockedUntil).not.toBeNull();
    expect(store.audits.filter((a) => a.action === "sign_in_failed")).toHaveLength(6);
  });

  it("accepts the correct password once the lock has expired and resets the counter", async () => {
    const { app, store } = await setup({ failedAttempts: 0, lockedUntil: new Date(Date.now() - 1000) });
    const res = await request(app).post("/api/auth/login").send({ email: "officer@example.com", password: TEST_PASSWORD });
    expect(res.status).toBe(200);
    expect(store.users[0]).toMatchObject({ failedAttempts: 0, lockedUntil: null });
  });

  it("restarts the count after an expired lock", async () => {
    const { app, store } = await setup({ failedAttempts: 4, lockedUntil: new Date(Date.now() - 1000) });
    await request(app).post("/api/auth/login").send({ email: "officer@example.com", password: "wrong" });
    expect(store.users[0]!.failedAttempts).toBe(1);
    expect(store.users[0]!.lockedUntil).toBeNull();
  });

  it("refuses a deactivated user even with the right password", async () => {
    const { app, store } = await setup({ active: false });
    const res = await request(app).post("/api/auth/login").send({ email: "officer@example.com", password: TEST_PASSWORD });
    expect(res.status).toBe(401);
    expect(store.sessions.size).toBe(0);
  });

  it("replaces a previous session on sign-in", async () => {
    const { app, store } = await setup();
    const first = await signIn(app);
    await request(app).post("/api/auth/login").set("Cookie", first.cookie).send({ email: "officer@example.com", password: TEST_PASSWORD });
    expect(store.sessions.size).toBe(1);
  });
});

describe("sessions", () => {
  it("returns the signed-in user from /me", async () => {
    const { app } = await setup();
    const { cookie, csrf } = await signIn(app);
    const res = await request(app).get("/api/auth/me").set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email: "officer@example.com", role: "officer", csrfToken: csrf });
  });

  it("answers 401 without a session or with an unknown one", async () => {
    const { app } = await setup();
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set("Cookie", "sid=unknown")).status).toBe(401);
  });

  it("answers 401 after 30 minutes idle", async () => {
    const { app, store } = await setup();
    const { cookie } = await signIn(app);
    const [session] = [...store.sessions.values()];
    session!.expiresAt = new Date(Date.now() - 1);
    const res = await request(app).get("/api/auth/me").set("Cookie", cookie);
    expect(res.status).toBe(401);
    expect(store.sessions.size).toBe(0);
  });

  it("slides the idle window on activity", async () => {
    const { app, store } = await setup();
    const { cookie } = await signIn(app);
    const [session] = [...store.sessions.values()];
    session!.expiresAt = new Date(Date.now() + 1000);
    await request(app).get("/api/auth/me").set("Cookie", cookie);
    expect(session!.expiresAt.getTime()).toBeGreaterThan(Date.now() + IDLE_TIMEOUT_MS - 5000);
  });

  it("ends a session when the user is deactivated", async () => {
    const { app, store } = await setup();
    const { cookie } = await signIn(app);
    store.users[0]!.active = false;
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).status).toBe(401);
  });
});

describe("POST /api/auth/logout", () => {
  it("needs a session and a CSRF token, then ends the session", async () => {
    const { app, store } = await setup();
    expect((await request(app).post("/api/auth/logout")).status).toBe(401);
    const { cookie, csrf } = await signIn(app);
    expect((await request(app).post("/api/auth/logout").set("Cookie", cookie)).status).toBe(403);
    expect((await request(app).post("/api/auth/logout").set("Cookie", cookie).set("x-csrf-token", "bad-token")).status).toBe(403);
    const ok = await request(app).post("/api/auth/logout").set("Cookie", cookie).set("x-csrf-token", csrf);
    expect(ok.status).toBe(204);
    expect(store.sessions.size).toBe(0);
  });
});

describe("POST /api/auth/change-password", () => {
  const next = "a much longer password";

  it("changes the password, clears the flag, and audits", async () => {
    const { app, store } = await setup({ mustChangePassword: true });
    const { cookie, csrf } = await signIn(app);
    const res = await request(app)
      .post("/api/auth/change-password")
      .set("Cookie", cookie)
      .set("x-csrf-token", csrf)
      .send({ currentPassword: TEST_PASSWORD, newPassword: next });
    expect(res.status).toBe(204);
    expect(store.users[0]!.mustChangePassword).toBe(false);
    expect(store.audits.at(-1)).toEqual({ action: "account_changed", accountId: 1, target: "user:1" });
    const again = await request(app).post("/api/auth/login").send({ email: "officer@example.com", password: next });
    expect(again.status).toBe(200);
  });

  it("rejects a short new password with 422", async () => {
    const { app } = await setup();
    const { cookie, csrf } = await signIn(app);
    const res = await request(app)
      .post("/api/auth/change-password")
      .set("Cookie", cookie)
      .set("x-csrf-token", csrf)
      .send({ currentPassword: TEST_PASSWORD, newPassword: "short" });
    expect(res.status).toBe(422);
    expect(res.body.errors.newPassword).toBeTruthy();
  });

  it("rejects a wrong current password with 422", async () => {
    const { app } = await setup();
    const { cookie, csrf } = await signIn(app);
    const res = await request(app)
      .post("/api/auth/change-password")
      .set("Cookie", cookie)
      .set("x-csrf-token", csrf)
      .send({ currentPassword: "not it at all", newPassword: next });
    expect(res.status).toBe(422);
    expect(res.body.errors.currentPassword).toBeTruthy();
  });
});
