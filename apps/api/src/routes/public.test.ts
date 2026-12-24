import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app";
import { createMemoryStore } from "../test-utils/memory-store";

const valid = {
  name: "Ada Lovelace",
  email: "Ada@Example.com",
  subject: "Council budget 2025",
  description: "Please send the council budget documents.",
  website: "",
};

function setup() {
  const store = createMemoryStore();
  return { store, app: createApp(store) };
}

describe("POST /api/requests", () => {
  it("creates a request with status new and a reference", async () => {
    const { app, store } = setup();
    const res = await request(app).post("/api/requests").send(valid);
    expect(res.status).toBe(201);
    expect(res.body.reference).toMatch(/^IR-\d{4}-00001$/);
    expect(store.requests).toHaveLength(1);
    expect(store.requests[0]).toMatchObject({ status: "new", email: "ada@example.com" });
  });

  it("numbers references sequentially and never reuses them", async () => {
    const { app } = setup();
    const a = await request(app).post("/api/requests").send(valid);
    const b = await request(app).post("/api/requests").send(valid);
    expect(a.body.reference).not.toBe(b.body.reference);
    expect(b.body.reference).toMatch(/-00002$/);
  });

  it("returns 422 field errors", async () => {
    const { app, store } = setup();
    const res = await request(app).post("/api/requests").send({ ...valid, email: "nope", name: "" });
    expect(res.status).toBe(422);
    expect(res.body.errors.email).toBeTruthy();
    expect(res.body.errors.name).toBeTruthy();
    expect(store.requests).toHaveLength(0);
  });

  it("returns 422 for a missing body", async () => {
    const { app } = setup();
    const res = await request(app).post("/api/requests");
    expect(res.status).toBe(422);
  });

  it("fakes a 201 and stores nothing when the honeypot is filled", async () => {
    const { app, store } = setup();
    const res = await request(app).post("/api/requests").send({ ...valid, website: "http://spam.example" });
    expect(res.status).toBe(201);
    expect(res.body.reference).toMatch(/^IR-\d{4}-\d{5}$/);
    expect(store.requests).toHaveLength(0);
  });

  it("limits to 5 per hour per IP", async () => {
    const { app } = setup();
    for (let i = 0; i < 5; i++) {
      expect((await request(app).post("/api/requests").send(valid)).status).toBe(201);
    }
    const res = await request(app).post("/api/requests").send(valid);
    expect(res.status).toBe(429);
  });
});

describe("POST /api/status", () => {
  async function submitted() {
    const ctx = setup();
    const { body } = await request(ctx.app).post("/api/requests").send(valid);
    return { ...ctx, reference: body.reference as string };
  }

  it("returns the request without a response while new", async () => {
    const { app, reference } = await submitted();
    const res = await request(app).post("/api/status").send({ reference, email: "ada@example.com" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ subject: valid.subject, status: "new" });
    expect(res.body.response).toBeUndefined();
    expect(res.body.createdAt).toBeTruthy();
    expect(res.body.updatedAt).toBeTruthy();
  });

  it("matches case-insensitively on email and reference", async () => {
    const { app, reference } = await submitted();
    const res = await request(app).post("/api/status").send({ reference: reference.toLowerCase(), email: "ADA@example.com" });
    expect(res.status).toBe(200);
  });

  it("shows the response only when answered or closed and visible", async () => {
    const { app, store, reference } = await submitted();
    const ask = () => request(app).post("/api/status").send({ reference, email: "ada@example.com" });
    Object.assign(store.requests[0]!, { status: "answered", response: "Here you go", responseVisible: false });
    expect((await ask()).body.response).toBeUndefined();
    store.requests[0]!.responseVisible = true;
    expect((await ask()).body.response).toBe("Here you go");
    store.requests[0]!.status = "closed";
    expect((await ask()).body.response).toBe("Here you go");
    store.requests[0]!.status = "in_progress";
    expect((await ask()).body.response).toBeUndefined();
  });

  it("answers wrong reference, wrong email and bad input identically", async () => {
    const { app, reference } = await submitted();
    const message = { message: "We found no request with these details." };
    const wrongRef = await request(app).post("/api/status").send({ reference: "IR-2000-00099", email: "ada@example.com" });
    const wrongEmail = await request(app).post("/api/status").send({ reference, email: "other@example.com" });
    const malformed = await request(app).post("/api/status").send({ reference: "", email: "x" });
    const noBody = await request(app).post("/api/status");
    for (const res of [wrongRef, wrongEmail, malformed, noBody]) {
      expect(res.status).toBe(404);
      expect(res.body).toEqual(message);
    }
  });
});
