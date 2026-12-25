import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app";
import { createMemoryStore } from "./test-utils/memory-store";

describe("static web client", () => {
  let root = "";

  afterEach(() => {
    vi.restoreAllMocks();
    if (root) fs.rmSync(root, { recursive: true, force: true });
    root = "";
  });

  it("serves the built client and falls back to index.html for unknown paths", async () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "api-static-"));
    fs.mkdirSync(path.join(root, "api"));
    fs.mkdirSync(path.join(root, "web", "dist"), { recursive: true });
    fs.writeFileSync(path.join(root, "web", "dist", "index.html"), "<html>spa shell</html>");
    fs.writeFileSync(path.join(root, "web", "dist", "app.js"), "console.info('asset');");
    vi.spyOn(process, "cwd").mockReturnValue(path.join(root, "api"));

    const app = createApp(createMemoryStore());
    const asset = await request(app).get("/app.js");
    expect(asset.status).toBe(200);
    expect(asset.text).toContain("asset");

    const spa = await request(app).get("/requests/some/deep/link");
    expect(spa.status).toBe(200);
    expect(spa.text).toBe("<html>spa shell</html>");

    expect((await request(app).get("/api/health")).body).toEqual({ status: "ok" });
  });

  it("does not serve a client when there is no build", async () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "api-static-"));
    fs.mkdirSync(path.join(root, "api"));
    vi.spyOn(process, "cwd").mockReturnValue(path.join(root, "api"));
    const res = await request(createApp(createMemoryStore())).get("/anything");
    expect(res.status).toBe(404);
  });
});

describe("error handler", () => {
  it("answers 500 with a generic body when a store call fails", async () => {
    const store = createMemoryStore();
    store.findRequestByReference = async () => {
      throw new Error("db exploded with secret detail");
    };
    const res = await request(createApp(store)).post("/api/status").send({ reference: "IR-2026-00001", email: "a@example.com" });
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Something went wrong" });
  });
});

describe("security headers and CORS", () => {
  it("sets helmet headers including HSTS", async () => {
    const res = await request(createApp(createMemoryStore())).get("/api/health");
    expect(res.headers["strict-transport-security"]).toContain("max-age=31536000");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });
});
