import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "@/test/match-media";
import { ThemeProvider, useTheme } from "./theme-provider";

function Probe() {
  const { theme, setTheme } = useTheme();
  return (
    <>
      <p>theme: {theme}</p>
      <button onClick={() => setTheme("dark")}>dark</button>
      <button onClick={() => setTheme("light")}>light</button>
      <button onClick={() => setTheme("system")}>system</button>
    </>
  );
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("ThemeProvider", () => {
  it("defaults to the system theme and follows the OS preference", () => {
    const media = stubMatchMedia(true);
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText("theme: system")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");

    act(() => media.fire(false));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("reads a stored choice and saves a new one", async () => {
    stubMatchMedia(false);
    localStorage.setItem("theme", "dark");
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText("theme: dark")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");

    await userEvent.click(screen.getByRole("button", { name: "light" }));
    expect(localStorage.getItem("theme")).toBe("light");
    expect(document.documentElement).not.toHaveClass("dark");

    await userEvent.click(screen.getByRole("button", { name: "system" }));
    expect(screen.getByText("theme: system")).toBeInTheDocument();
  });

  it("ignores an invalid stored value and uses the given default and key", () => {
    stubMatchMedia(false);
    localStorage.setItem("custom", "purple");
    render(
      <ThemeProvider defaultTheme="light" storageKey="custom">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText("theme: light")).toBeInTheDocument();
  });

  it("keeps working when storage is unavailable", async () => {
    stubMatchMedia(false);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    render(
      <ThemeProvider defaultTheme="light">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText("theme: light")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "dark" }));
    expect(screen.getByText("theme: dark")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("has a harmless default context outside the provider", async () => {
    render(<Probe />);
    expect(screen.getByText("theme: system")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "dark" }));
    expect(screen.getByText("theme: system")).toBeInTheDocument();
  });
});
