import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";
import { escapeLike } from "../pg-store";
import { createMemoryStore, makeRequest, makeUser, TEST_PASSWORD } from "../test-utils/memory-store";

async function setup(role: "officer" | "administrator" = "officer") {
  const rows = [
    makeRequest({ id: 1, reference: "IR-2026-00001", subject: "Road repair records", createdAt: new Date("2026-01-01") }),
    makeRequest({ id: 2, reference: "IR-2026-00002", name: "Sam 100%", subject: "School budget", status: "in_progress", createdAt: new Date("2026-01-02") }),
    makeRequest({ id: 3, reference: "IR-2026-00003", subject: "Answered thing", status: "answered", response: "Done", responseVisible: true, createdAt: new Date("2026-01-03") }),
    makeRequest({ id: 4, reference: "IR-2026-00004", subject: "Closed thing", status: "closed", closingReason: "Other", createdAt: new Date("2026-01-04") }),
  ];
  const store = createMemoryStore([await makeUser({ role })], rows);
  const app = createApp(store);
  const login = await request(app).post("/api/auth/login").send({ email: "officer@example.com", password: TEST_PASSWORD });
  const cookie = (login.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;
  const csrf = login.body.csrfToken as string;
  const post = (ref: string, body?: object) =>
    request(app).post(`/api/staff/requests/${ref}/transition`).set("Cookie", cookie).set("X-CSRF-Token", csrf).send(body);
  const get = (path: string) => request(app).get(`/api/staff/requests${path}`).set("Cookie", cookie);
  return { app, cookie, store, post, get };
}

describe("access", () => {
  it("401 without a session", async () => {
    const { app } = await setup();
    expect((await request(app).get("/api/staff/requests")).status).toBe(401);
  });

  it("403 for an administrator", async () => {
    const { get } = await setup("administrator");
    expect((await get("")).status).toBe(403);
  });

  it("403 on a mutation without CSRF", async () => {
    const { app, cookie } = await setup();
    const res = await request(app).post("/api/staff/requests/IR-2026-00001/transition").set("Cookie", cookie).send({ to: "in_progress" });
    expect(res.status).toBe(403);
  });
});

describe("GET /api/staff/requests", () => {
  it("lists newest first with paging data", async () => {
    const { get } = await setup();
    const res = await get("");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 4, page: 1, pageSize: 20 });
    expect(res.body.items.map((r: { id: number }) => r.id)).toEqual([4, 3, 2, 1]);
  });

  it("searches case-insensitively and combines with status", async () => {
    const { get } = await setup();
    expect((await get("?q=ROAD")).body.total).toBe(1);
    expect((await get("?q=thing&status=closed")).body.items).toHaveLength(1);
    expect((await get("?q=road&status=closed")).body.total).toBe(0);
  });

  it("rejects a bad status or page", async () => {
    const { get } = await setup();
    expect((await get("?status=bogus")).status).toBe(422);
    expect((await get("?page=0")).status).toBe(422);
    expect((await get("?page=x")).status).toBe(422);
  });

  it("uses the first value of repeated query parameters", async () => {
    const { get } = await setup();
    const res = await get("?q=road&q=school&status=new&status=closed&page=1&page=9");
    expect(res.status).toBe(200);
    expect(res.body.items.map((r: { reference: string }) => r.reference)).toEqual(["IR-2026-00001"]);
  });

  it("treats an empty status as no filter", async () => {
    const { get } = await setup();
    expect((await get("?status=")).body.total).toBe(4);
  });

  it("returns an empty page past the end", async () => {
    const { get } = await setup();
    expect((await get("?page=2")).body.items).toEqual([]);
  });
});

describe("escapeLike", () => {
  it("escapes wildcards and backslashes", () => {
    expect(escapeLike("50%_a\\b")).toBe("50\\%\\_a\\\\b");
  });
});

describe("GET /api/staff/requests/:reference", () => {
  it("returns the request and its history", async () => {
    const { get, post } = await setup();
    await post("IR-2026-00001", { to: "in_progress" });
    const res = await get("/IR-2026-00001");
    expect(res.status).toBe(200);
    expect(res.body.request.status).toBe("in_progress");
    expect(res.body.history[0]).toMatchObject({ fromStatus: "new", toStatus: "in_progress", officerName: "Test Officer" });
  });

  it("404s for an unknown reference", async () => {
    const { get } = await setup();
    expect((await get("/IR-0")).status).toBe(404);
  });
});

describe("POST transition", () => {
  it("starts work and audits", async () => {
    const { post, store } = await setup();
    const res = await post("IR-2026-00001", { to: "in_progress" });
    expect(res.status).toBe(200);
    expect(res.body.request.status).toBe("in_progress");
    expect(store.audits.map((a) => a.action)).toContain("status_change");
  });

  it("answers with a response and makes it visible", async () => {
    const { post, store } = await setup();
    const res = await post("IR-2026-00002", { to: "answered", response: "  Here you go  " });
    expect(res.body.request).toMatchObject({ status: "answered", response: "Here you go", responseVisible: true });
    expect(store.audits.map((a) => a.action).filter((a) => a !== "sign_in")).toEqual(["status_change", "response_saved"]);
  });

  it("422 when answering without a response", async () => {
    const { post } = await setup();
    const res = await post("IR-2026-00002", { to: "answered", response: "   " });
    expect(res.status).toBe(422);
    expect(res.body.errors.response).toBeTruthy();
  });

  it("422 on an overlong response", async () => {
    const { post } = await setup();
    expect((await post("IR-2026-00002", { to: "answered", response: "x".repeat(5001) })).status).toBe(422);
  });

  it("closing from in_progress needs a valid reason", async () => {
    const { post } = await setup();
    expect((await post("IR-2026-00002", { to: "closed" })).body.errors.closingReason).toBeTruthy();
    expect((await post("IR-2026-00002", { to: "closed", closingReason: "Nope" })).status).toBe(422);
    const ok = await post("IR-2026-00002", { to: "closed", closingReason: "Duplicate" });
    expect(ok.body.request).toMatchObject({ status: "closed", closingReason: "Duplicate" });
  });

  it("closing from answered needs no reason", async () => {
    const { post } = await setup();
    const res = await post("IR-2026-00003", { to: "closed" });
    expect(res.body.request).toMatchObject({ status: "closed", closingReason: null });
  });

  it("reopening an answered request hides the response", async () => {
    const { post } = await setup();
    const res = await post("IR-2026-00003", { to: "in_progress" });
    expect(res.body.request).toMatchObject({ status: "in_progress", responseVisible: false, response: "Done" });
  });

  it("records a closing reason when closing from answered too", async () => {
    const { post } = await setup();
    const res = await post("IR-2026-00003", { to: "closed", closingReason: "Duplicate" });
    expect(res.body.request).toMatchObject({ status: "closed", closingReason: "Duplicate" });
  });

  it("ignores a non-string response when not answering", async () => {
    const { post, store } = await setup();
    const res = await post("IR-2026-00001", { to: "in_progress", response: 42 });
    expect(res.status).toBe(200);
    expect(res.body.request.response).toBeNull();
    expect(store.audits.map((a) => a.action)).not.toContain("response_saved");
  });

  it("reopens a closed request and clears the reason", async () => {
    const { post } = await setup();
    const res = await post("IR-2026-00004", { to: "in_progress" });
    expect(res.body.request).toMatchObject({ status: "in_progress", closingReason: null });
  });

  it("409 for transitions outside the table", async () => {
    const { post } = await setup();
    expect((await post("IR-2026-00001", { to: "answered", response: "x" })).status).toBe(409);
    expect((await post("IR-2026-00004", { to: "closed", closingReason: "Other" })).status).toBe(409);
  });

  it("422 for a bad status, 404 for an unknown reference", async () => {
    const { post } = await setup();
    expect((await post("IR-2026-00001", { to: "bogus" })).status).toBe(422);
    expect((await post("IR-2026-00001")).status).toBe(422);
    expect((await post("IR-0", { to: "in_progress" })).status).toBe(404);
  });
});
