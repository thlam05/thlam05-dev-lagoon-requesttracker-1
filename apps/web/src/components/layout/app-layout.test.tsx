import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/auth/auth-context";
import { ThemeProvider } from "@/components/theme-provider";
import { stubMatchMedia } from "@/test/match-media";
import { administrator, mockApi, officer } from "@/test/mock-api";
import { AppLayout } from "./app-layout";

beforeEach(() => {
  stubMatchMedia(false);
  window.history.pushState({}, "", "/");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderLayout() {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <AppLayout>
          <p>Body</p>
        </AppLayout>
      </AuthProvider>
    </ThemeProvider>,
  );
}

const desktopNav = () => screen.getAllByRole("navigation", { name: "Main" })[0]!;

describe("AppLayout", () => {
  it("shows the public links and no account menu to a visitor", async () => {
    mockApi({ "GET /api/auth/me": { status: 401, body: { error: "Sign in required" } } });
    renderLayout();
    expect(await within(desktopNav()).findByRole("link", { name: /Check status/ })).toBeInTheDocument();
    expect(screen.queryByTestId("user-menu")).not.toBeInTheDocument();
  });

  it("shows only Requests to an officer", async () => {
    mockApi({ "GET /api/auth/me": { body: officer } });
    renderLayout();
    expect(await screen.findByRole("button", { name: /Account: Olivia Officer/ })).toBeInTheDocument();
    expect(within(desktopNav()).getByRole("link", { name: /Requests/ })).toBeInTheDocument();
    expect(within(desktopNav()).queryByRole("link", { name: /Officers/ })).not.toBeInTheDocument();
  });

  it("shows every staff link to an administrator", async () => {
    mockApi({ "GET /api/auth/me": { body: administrator } });
    renderLayout();
    expect(await screen.findByRole("button", { name: /Account: Adam Administrator/ })).toBeInTheDocument();
    for (const name of [/Requests/, /Dashboard/, /Officers/]) {
      expect(within(desktopNav()).getByRole("link", { name })).toBeInTheDocument();
    }
  });
});
