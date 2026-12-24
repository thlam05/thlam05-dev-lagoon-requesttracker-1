import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/mock-api";
import { api, ApiError, setCsrfToken } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
  setCsrfToken("");
});

describe("api client", () => {
  it("returns parsed JSON for GET without a CSRF header", async () => {
    const { calls } = mockApi({ "GET /api/health": { body: { status: "ok" } } });
    expect(await api.health()).toEqual({ status: "ok" });
    expect((calls[0]!.init!.headers as Record<string, string>)["X-CSRF-Token"]).toBeUndefined();
  });

  it("sends the CSRF token and a JSON body on POST", async () => {
    const { calls } = mockApi({ "POST /api/auth/login": { body: { role: "officer", mustChangePassword: false, csrfToken: "t" } } });
    setCsrfToken("abc");
    await api.login("a@b.co", "pw");
    const init = calls[0]!.init!;
    expect((init.headers as Record<string, string>)["X-CSRF-Token"]).toBe("abc");
    expect(JSON.parse(init.body as string)).toEqual({ email: "a@b.co", password: "pw" });
  });

  it("handles an empty 204 response", async () => {
    mockApi({ "POST /api/auth/logout": { status: 204 }, "POST /api/auth/change-password": { status: 204 } });
    await expect(api.logout()).resolves.toBeUndefined();
    await expect(api.changePassword("old", "new")).resolves.toBeUndefined();
  });

  it("throws ApiError with the server message", async () => {
    mockApi({ "GET /api/auth/me": { status: 401, body: { error: "Sign in required" } } });
    await expect(api.me()).rejects.toMatchObject({ status: 401, message: "Sign in required" });
  });

  it("carries field errors from a 422", async () => {
    mockApi({ "POST /api/auth/login": { status: 422, body: { errors: { email: "Enter a valid email address" } } } });
    const err = await api.login("x", "y").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.errors).toEqual({ email: "Enter a valid email address" });
  });

  it("falls back to a generic message", async () => {
    mockApi({ "GET /api/auth/me": { status: 500, body: {} } });
    await expect(api.me()).rejects.toMatchObject({ message: "Request failed (500)" });
  });
});
