import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "@/test/match-media";
import { mockApi } from "@/test/mock-api";

beforeEach(() => {
  vi.resetModules();
  stubMatchMedia(false);
  window.history.pushState({}, "", "/status");
  mockApi({ "GET /api/auth/me": { status: 401, body: { error: "Sign in required" } } });
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("main", () => {
  it("mounts the app into #root with its providers", async () => {
    document.body.innerHTML = '<div id="root"></div>';
    await import("./main");
    expect(await screen.findByRole("heading", { name: "Check request status" })).toBeInTheDocument();
  });

  it("fails loudly when there is no root element", async () => {
    await expect(import("./main")).rejects.toThrow("Root element not found");
  });
});
