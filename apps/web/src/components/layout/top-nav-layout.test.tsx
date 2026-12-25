import { render, screen, within } from "@testing-library/react";
import { Home } from "lucide-react";
import type { ReactElement } from "react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "@/components/theme-provider";
import { stubMatchMedia } from "@/test/match-media";
import { TopNavLayout } from "./top-nav-layout";

beforeEach(() => {
  stubMatchMedia(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderAt(path: string, ui: ReactElement) {
  window.history.pushState({}, "", path);
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

describe("TopNavLayout", () => {
  it("lists the default public links in both navigation bars and marks the current page", () => {
    renderAt(
      "/status",
      <TopNavLayout>
        <p>Body</p>
      </TopNavLayout>,
    );
    expect(screen.getByText("Body")).toBeInTheDocument();
    const bars = screen.getAllByRole("navigation", { name: "Main" });
    expect(bars).toHaveLength(2);
    for (const bar of bars) {
      expect(within(bar).getByRole("link", { name: /Check status/ })).toHaveAttribute("aria-current", "page");
      expect(within(bar).getByRole("link", { name: /Submit request/ })).not.toHaveAttribute("aria-current");
    }
    expect(screen.queryByTestId("user-menu")).not.toBeInTheDocument();
  });

  it("shows the user menu and signs out from it", async () => {
    const onSignOut = vi.fn();
    renderAt(
      "/requests/IR-1",
      <TopNavLayout
        items={[{ title: "Requests", href: "/requests", icon: Home }]}
        user={{ user: { name: "Olivia Officer", email: "officer@example.com" }, onSignOut }}
      >
        <p>Body</p>
      </TopNavLayout>,
    );
    for (const link of screen.getAllByRole("link", { name: /Requests/ })) {
      expect(link).toHaveAttribute("aria-current", "page");
    }
    await userEvent.click(screen.getByTestId("user-menu"));
    expect(await screen.findByText("officer@example.com")).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });
});
