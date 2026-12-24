import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "@/auth/auth-context";
import { administrator, mockApi, officer } from "@/test/mock-api";
import App from "./App";

function visit(path: string) {
  window.history.pushState({}, "", path);
  return render(<App />);
}

const signedOut = { "GET /api/auth/me": { status: 401, body: { error: "Sign in required" } } };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("public routes", () => {
  it.each([
    ["/", "Submit an information request"],
    ["/submitted", "Request submitted"],
    ["/status", "Check request status"],
  ])("renders %s without signing in", async (path, heading) => {
    mockApi(signedOut);
    visit(path);
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
  });

  it("shows a not-found message for unknown paths", async () => {
    mockApi(signedOut);
    visit("/nowhere");
    expect(await screen.findByText("Page not found.")).toBeInTheDocument();
  });
});

describe("guards", () => {
  it("sends a signed-out visitor from /requests to /login", async () => {
    mockApi(signedOut);
    visit("/requests");
    expect(await screen.findByText("Staff sign in")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/login");
  });

  it("shows the loading state while the session is checked", () => {
    mockApi({ "GET /api/auth/me": () => ({ status: 401 }) });
    visit("/requests");
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  });

  it("lets an officer open /requests and a request, but not /dashboard", async () => {
    mockApi({ "GET /api/auth/me": { body: officer } });
    visit("/requests");
    expect(await screen.findByRole("heading", { name: "Requests" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("renders a request page for staff", async () => {
    mockApi({
      "GET /api/auth/me": { body: officer },
      "GET /api/staff/requests/IR-2026-00001": {
        body: {
          request: {
            id: 1,
            reference: "IR-2026-00001",
            name: "Rita Requester",
            email: "rita@example.com",
            subject: "Road repair records",
            description: "Please send the records.",
            status: "new",
            response: null,
            responseVisible: false,
            closingReason: null,
            createdAt: "2026-01-01T10:00:00Z",
            updatedAt: "2026-01-01T10:00:00Z",
          },
          history: [],
        },
      },
    });
    visit("/requests/IR-2026-00001");
    expect(await screen.findByRole("heading", { name: "IR-2026-00001" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start work" })).toBeInTheDocument();
  });

  it("tells an officer they have no access to /dashboard and /officers", async () => {
    mockApi({ "GET /api/auth/me": { body: officer } });
    visit("/dashboard");
    expect(await screen.findByRole("heading", { name: "You do not have access" })).toBeInTheDocument();
  });

  it("lets an administrator open /dashboard and /officers", async () => {
    mockApi({ "GET /api/auth/me": { body: administrator } });
    visit("/dashboard");
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Officers" }).length).toBeGreaterThan(0);
  });

  it("renders the officers page for an administrator", async () => {
    mockApi({ "GET /api/auth/me": { body: administrator } });
    visit("/officers");
    expect(await screen.findByRole("heading", { name: "Officers" })).toBeInTheDocument();
  });
});

describe("login page", () => {
  it("signs in and moves to /requests", async () => {
    let signedIn = false;
    mockApi({
      "GET /api/auth/me": () => (signedIn ? { body: officer } : { status: 401, body: {} }),
      "POST /api/auth/login": () => {
        signedIn = true;
        return { body: { role: "officer", mustChangePassword: false, csrfToken: "csrf-1" } };
      },
    });
    visit("/login");
    await userEvent.type(await screen.findByLabelText("Email"), "officer@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct horse battery");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { name: "Requests" })).toBeInTheDocument();
  });

  it("shows the server message when sign-in fails", async () => {
    mockApi({ ...signedOut, "POST /api/auth/login": { status: 401, body: { error: "Invalid email or password" } } });
    visit("/login");
    await userEvent.type(await screen.findByLabelText("Email"), "officer@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  });

  it("shows a generic message when the network fails", async () => {
    mockApi(signedOut);
    visit("/login");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await userEvent.type(await screen.findByLabelText("Email"), "officer@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not sign in. Try again.");
  });

  it("redirects a signed-in user away from /login", async () => {
    mockApi({ "GET /api/auth/me": { body: officer } });
    visit("/login");
    await waitFor(() => expect(window.location.pathname).toBe("/requests"));
  });
});

describe("sign out", () => {
  it("returns to the public view", async () => {
    mockApi({ "GET /api/auth/me": { body: officer }, "POST /api/auth/logout": { status: 204 } });
    visit("/requests");
    await userEvent.click(await screen.findByRole("button", { name: /Account: Olivia Officer/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: /Account:/ })).not.toBeInTheDocument());
  });
});

describe("useAuth", () => {
  it("throws outside the provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    function Probe() {
      useAuth();
      return null;
    }
    expect(() => render(<Probe />)).toThrow("useAuth must be used inside AuthProvider");
    spy.mockRestore();
  });
});
