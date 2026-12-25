import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "@/components/theme-provider";
import { stubMatchMedia } from "@/test/match-media";
import { ModeToggle } from "./mode-toggle";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
  stubMatchMedia(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ModeToggle", () => {
  it("switches the colour mode from the menu", async () => {
    render(
      <ThemeProvider>
        <ModeToggle />
      </ThemeProvider>,
    );
    const open = () => userEvent.click(screen.getByRole("button", { name: "Change colour mode" }));

    await open();
    await userEvent.click(await screen.findByRole("menuitem", { name: "Dark" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("dark");

    await open();
    await userEvent.click(await screen.findByRole("menuitem", { name: "Light" }));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("light");

    await open();
    await userEvent.click(await screen.findByRole("menuitem", { name: "System" }));
    expect(localStorage.getItem("theme")).toBe("system");
  });
});
