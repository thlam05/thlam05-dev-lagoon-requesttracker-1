import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Component, type ReactNode } from "react";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { afterEach, describe, expect, it, vi } from "vitest";
import { administrator, mockApi, officer } from "@/test/mock-api";
import { AuthProvider, useAuth } from "./auth-context";
import { RequireRole } from "./RequireRole";

afterEach(() => {
  vi.unstubAllGlobals();
});

function Probe() {
  const { status, user, signIn, signOut } = useAuth();
  return (
    <>
      <p>status: {status}</p>
      <p>user: {user ? user.name : "none"}</p>
      <button onClick={() => void signIn("officer@example.com", "pw").catch(() => undefined)}>sign in</button>
      <button onClick={() => void signOut()}>sign out</button>
    </>
  );
}

describe("AuthProvider", () => {
  it("loads the signed-in user", async () => {
    mockApi({ "GET /api/auth/me": { body: officer } });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByText("status: loading")).toBeInTheDocument();
    expect(await screen.findByText("user: Olivia Officer")).toBeInTheDocument();
    expect(screen.getByText("status: ready")).toBeInTheDocument();
  });

  it("is ready with no user when the session check fails", async () => {
    mockApi({ "GET /api/auth/me": { status: 401, body: { error: "Sign in required" } } });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText("status: ready")).toBeInTheDocument();
    expect(screen.getByText("user: none")).toBeInTheDocument();
  });

  it("signs in, reloads the user, then signs out even if the server call fails", async () => {
    let signedIn = false;
    const { calls } = mockApi({
      "GET /api/auth/me": () => (signedIn ? { body: officer } : { status: 401, body: { error: "Sign in required" } }),
      "POST /api/auth/login": () => {
        signedIn = true;
        return { body: { role: "officer", mustChangePassword: false, csrfToken: "csrf-1" } };
      },
      "POST /api/auth/logout": { status: 500, body: { error: "boom" } },
    });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await screen.findByText("user: none");
    await userEvent.click(screen.getByRole("button", { name: "sign in" }));
    expect(await screen.findByText("user: Olivia Officer")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "sign out" }));
    expect(await screen.findByText("user: none")).toBeInTheDocument();
    expect(calls.map((c) => c.key)).toContain("POST /api/auth/logout");
  });

  it("refuses useAuth outside the provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    class Boundary extends Component<{ children: ReactNode }, { message: string | null }> {
      state = { message: null as string | null };
      static getDerivedStateFromError(error: Error) {
        return { message: error.message };
      }
      render() {
        return this.state.message ?? this.props.children;
      }
    }
    render(
      <Boundary>
        <Probe />
      </Boundary>,
    );
    expect(screen.getByText("useAuth must be used inside AuthProvider")).toBeInTheDocument();
    spy.mockRestore();
  });
});

function guarded(path: string, roles: ("officer" | "administrator")[]) {
  const { hook } = memoryLocation({ path, record: true });
  return render(
    <Router hook={hook}>
      <AuthProvider>
        <RequireRole roles={roles}>
          <p>Secret page</p>
        </RequireRole>
        <Probe />
      </AuthProvider>
    </Router>,
  );
}

describe("RequireRole", () => {
  it("shows a loading state until the session is known", async () => {
    mockApi({ "GET /api/auth/me": { body: officer } });
    guarded("/x", ["officer"]);
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(await screen.findByText("Secret page")).toBeInTheDocument();
  });

  it("redirects a visitor to the login page", async () => {
    mockApi({ "GET /api/auth/me": { status: 401, body: { error: "Sign in required" } } });
    guarded("/x", ["officer"]);
    await waitFor(() => expect(screen.queryByText("Secret page")).not.toBeInTheDocument());
    expect(screen.getByText("user: none")).toBeInTheDocument();
  });

  it("tells the wrong role they have no access", async () => {
    mockApi({ "GET /api/auth/me": { body: officer } });
    guarded("/x", ["administrator"]);
    expect(await screen.findByRole("heading", { name: "You do not have access" })).toBeInTheDocument();
    expect(screen.queryByText("Secret page")).not.toBeInTheDocument();
  });

  it("lets an allowed role through", async () => {
    mockApi({ "GET /api/auth/me": { body: administrator } });
    guarded("/x", ["officer", "administrator"]);
    expect(await screen.findByText("Secret page")).toBeInTheDocument();
  });
});
