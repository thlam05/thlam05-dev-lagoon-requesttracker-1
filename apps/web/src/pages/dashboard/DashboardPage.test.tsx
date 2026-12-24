import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/auth/auth-context";
import { administrator, mockApi } from "@/test/mock-api";
import DashboardPage from "./DashboardPage";

afterEach(() => {
  vi.unstubAllGlobals();
});

function show() {
  return render(
    <AuthProvider>
      <DashboardPage />
    </AuthProvider>,
  );
}

describe("DashboardPage", () => {
  it("shows a loading state, then a card per status and the total", async () => {
    mockApi({
      "GET /api/auth/me": { body: administrator },
      "GET /api/admin/dashboard": { body: { new: 3, in_progress: 2, answered: 1, closed: 1234, total: 1240 } },
    });
    show();
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(await screen.findByTestId("count-new")).toHaveTextContent("3");
    expect(screen.getByTestId("count-in_progress")).toHaveTextContent("2");
    expect(screen.getByTestId("count-answered")).toHaveTextContent("1");
    expect(screen.getByTestId("count-closed")).toHaveTextContent("1,234");
    expect(screen.getByTestId("count-total")).toHaveTextContent("1,240");
    expect(screen.getByText("In progress")).toBeInTheDocument();
  });

  it("shows an error with a retry that reloads", async () => {
    let fail = true;
    mockApi({
      "GET /api/auth/me": { body: administrator },
      "GET /api/admin/dashboard": () =>
        fail ? { status: 500, body: { error: "boom" } } : { body: { new: 0, in_progress: 0, answered: 0, closed: 0, total: 0 } },
    });
    show();
    expect(await screen.findByText("Could not load the dashboard.")).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("count-total")).toHaveTextContent("0");
  });
});
