import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/auth/auth-context";
import { administrator, mockApi } from "@/test/mock-api";
import OfficersPage from "./OfficersPage";

afterEach(() => {
  vi.unstubAllGlobals();
});

const olivia = {
  id: 3,
  name: "Olivia Officer",
  email: "olivia@example.com",
  active: true,
  mustChangePassword: false,
  createdAt: "2026-03-12T10:00:00Z",
};
const owen = { ...olivia, id: 4, name: "Owen Gone", email: "owen@example.com", active: false };
const SHOWN_ONCE = "test-token-one";
const SHOWN_AGAIN = "test-token-two";
const me = { ...administrator, id: 3 };

function show() {
  return render(
    <AuthProvider>
      <OfficersPage />
    </AuthProvider>,
  );
}

const findTable = () => screen.findByRole("table");
const base = { "GET /api/auth/me": { body: administrator } };

describe("OfficersPage states", () => {
  it("shows loading, then the officers as a table and as cards", async () => {
    mockApi({ ...base, "GET /api/admin/officers": { body: [olivia, owen] } });
    show();
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(await within(await findTable()).findByText("Olivia Officer")).toBeInTheDocument();
    expect(within(await findTable()).getByText("Deactivated")).toBeInTheDocument();
    expect(screen.getByTestId("officer-card-3")).toHaveTextContent("olivia@example.com");
    expect(within(await findTable()).queryByRole("button", { name: "Deactivate Owen Gone" })).not.toBeInTheDocument();
  });

  it("shows an empty state that offers to add an officer", async () => {
    mockApi({ ...base, "GET /api/admin/officers": { body: [] } });
    show();
    expect(await screen.findByText("No officers yet")).toBeInTheDocument();
  });

  it("shows an error state with retry", async () => {
    let fail = true;
    mockApi({ ...base, "GET /api/admin/officers": () => (fail ? { status: 500, body: {} } : { body: [olivia] }) });
    show();
    expect(await screen.findByText("Could not load officers.")).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await within(await findTable()).findByText("Olivia Officer")).toBeInTheDocument();
  });

  it("hides Deactivate on the signed-in account", async () => {
    mockApi({ "GET /api/auth/me": { body: me }, "GET /api/admin/officers": { body: [olivia] } });
    show();
    await within(await findTable()).findByText("Olivia Officer");
    expect(within(await findTable()).queryByRole("button", { name: "Deactivate Olivia Officer" })).not.toBeInTheDocument();
  });
});

describe("adding an officer", () => {
  it("shows the temporary password once in a dialog", async () => {
    mockApi({
      ...base,
      "GET /api/admin/officers": { body: [] },
      "POST /api/admin/officers": () => ({ status: 201, body: { officer: olivia, temporaryPassword: SHOWN_ONCE } }),
    });
    show();
    await userEvent.click((await screen.findAllByRole("button", { name: "Add officer" }))[0]!);
    await userEvent.type(screen.getByLabelText("Name"), "Olivia Officer");
    await userEvent.type(screen.getByLabelText("Email"), "olivia@example.com");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add officer" }));
    expect(await screen.findByTestId("temporary-password")).toHaveTextContent(SHOWN_ONCE);
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByTestId("temporary-password")).not.toBeInTheDocument();
    expect(await within(await findTable()).findByText("Olivia Officer")).toBeInTheDocument();
  });

  it("shows a field error for a duplicate email", async () => {
    mockApi({
      ...base,
      "GET /api/admin/officers": { body: [olivia] },
      "POST /api/admin/officers": { status: 422, body: { errors: { email: "An account with this email already exists" } } },
    });
    show();
    await userEvent.click(await screen.findByRole("button", { name: "Add officer" }));
    await userEvent.type(screen.getByLabelText("Name"), "Another");
    await userEvent.type(screen.getByLabelText("Email"), "olivia@example.com");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add officer" }));
    expect(await screen.findByText("An account with this email already exists")).toBeInTheDocument();
  });

  it("shows a general error for other failures and closes on cancel", async () => {
    mockApi({ ...base, "GET /api/admin/officers": { body: [olivia] }, "POST /api/admin/officers": { status: 500, body: { error: "Server down" } } });
    show();
    await userEvent.click(await screen.findByRole("button", { name: "Add officer" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add officer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Server down");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("falls back to a generic message when the network fails", async () => {
    mockApi({ ...base, "GET /api/admin/officers": { body: [olivia] } });
    show();
    await userEvent.click(await screen.findByRole("button", { name: "Add officer" }));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add officer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the officer. Try again.");
  });
});

describe("editing, resetting and deactivating", () => {
  it("edits an officer and updates the row", async () => {
    const { calls } = mockApi({
      ...base,
      "GET /api/admin/officers": { body: [olivia] },
      "PATCH /api/admin/officers/3": () => ({ body: { ...olivia, name: "Olivia Renamed" } }),
    });
    show();
    await userEvent.click(await within(await findTable()).findByRole("button", { name: "Edit Olivia Officer" }));
    const name = screen.getByLabelText("Name");
    expect(name).toHaveValue("Olivia Officer");
    await userEvent.clear(name);
    await userEvent.type(name, "Olivia Renamed");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await within(await findTable()).findByText("Olivia Renamed")).toBeInTheDocument();
    expect(calls.some((c) => c.key === "PATCH /api/admin/officers/3")).toBe(true);
  });

  it("resets a password and shows the new one once", async () => {
    mockApi({
      ...base,
      "GET /api/admin/officers": { body: [olivia] },
      "POST /api/admin/officers/3/reset-password": { body: { officer: { ...olivia, mustChangePassword: true }, temporaryPassword: SHOWN_AGAIN } },
    });
    show();
    await userEvent.click(await within(await findTable()).findByRole("button", { name: "Reset password for Olivia Officer" }));
    expect(await screen.findByTestId("temporary-password")).toHaveTextContent(SHOWN_AGAIN);
  });

  it("survives a failed reset", async () => {
    mockApi({ ...base, "GET /api/admin/officers": { body: [olivia] }, "POST /api/admin/officers/3/reset-password": { status: 500, body: {} } });
    show();
    await userEvent.click(await within(await findTable()).findByRole("button", { name: "Reset password for Olivia Officer" }));
    expect(screen.queryByTestId("temporary-password")).not.toBeInTheDocument();
  });

  it("asks for confirmation before deactivating, then marks the officer deactivated", async () => {
    const { calls } = mockApi({
      ...base,
      "GET /api/admin/officers": { body: [olivia] },
      "POST /api/admin/officers/3/deactivate": { body: { ...olivia, active: false } },
    });
    show();
    await userEvent.click(await within(await findTable()).findByRole("button", { name: "Deactivate Olivia Officer" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(calls.some((c) => c.key.endsWith("/deactivate"))).toBe(false);
    await userEvent.click(within(confirm).getByRole("button", { name: "Deactivate" }));
    expect(await within(await findTable()).findByText("Deactivated")).toBeInTheDocument();
  });

  it("cancelling the confirmation changes nothing", async () => {
    const { calls } = mockApi({ ...base, "GET /api/admin/officers": { body: [olivia] } });
    show();
    await userEvent.click(await within(await findTable()).findByRole("button", { name: "Deactivate Olivia Officer" }));
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
    expect(calls.some((c) => c.key.endsWith("/deactivate"))).toBe(false);
  });

  it("survives a failed deactivation", async () => {
    mockApi({ ...base, "GET /api/admin/officers": { body: [olivia] }, "POST /api/admin/officers/3/deactivate": { status: 422, body: { error: "You cannot deactivate your own account" } } });
    show();
    await userEvent.click(await within(await findTable()).findByRole("button", { name: "Deactivate Olivia Officer" }));
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Deactivate" }));
    expect(await within(await findTable()).findByText("Active")).toBeInTheDocument();
  });
});
