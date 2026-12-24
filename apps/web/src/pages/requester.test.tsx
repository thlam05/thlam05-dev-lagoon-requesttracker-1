import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/mock-api";
import App from "@/App";

const signedOut = { "GET /api/auth/me": { status: 401, body: { error: "Sign in required" } } };

function visit(path: string) {
  window.history.pushState({}, "", path);
  return render(<App />);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("submit page", () => {
  it("shows field errors beside the fields and keeps typed text", async () => {
    const { calls } = mockApi({
      ...signedOut,
      "POST /api/requests": { status: 422, body: { errors: { subject: "Subject must be at least 5 characters" } } },
    });
    const user = userEvent.setup();
    visit("/");
    await user.type(await screen.findByLabelText("Your name"), "Ada Lovelace");
    await user.type(screen.getByLabelText("Subject"), "abc");
    await user.click(screen.getByRole("button", { name: "Submit request" }));
    expect(await screen.findByText("Subject must be at least 5 characters")).toBeInTheDocument();
    expect(screen.getByLabelText("Subject")).toHaveValue("abc");
    expect(screen.getByLabelText("Your name")).toHaveValue("Ada Lovelace");
    expect(calls.some((c) => c.key === "POST /api/requests")).toBe(true);
  });

  it("goes to /submitted with the reference on success", async () => {
    mockApi({ ...signedOut, "POST /api/requests": { status: 201, body: { reference: "IR-2026-00007" } } });
    const user = userEvent.setup();
    visit("/");
    await user.type(await screen.findByLabelText("Your name"), "Ada Lovelace");
    await user.click(screen.getByRole("button", { name: "Submit request" }));
    expect(await screen.findByText("IR-2026-00007")).toBeInTheDocument();
    expect(screen.getByText(/Keep this number/)).toBeInTheDocument();
    expect(window.location.pathname).toBe("/submitted");
  });

  it("shows a general error when the server fails", async () => {
    mockApi({ ...signedOut, "POST /api/requests": { status: 500, body: { error: "Boom" } } });
    const user = userEvent.setup();
    visit("/");
    await user.click(await screen.findByRole("button", { name: "Submit request" }));
    expect(await screen.findByText("Boom")).toBeInTheDocument();
  });

  it("shows a fallback error when the request cannot be sent", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes("/api/auth/me")) return new Response(JSON.stringify({ error: "x" }), { status: 401 });
        throw new TypeError("offline");
      }),
    );
    const user = userEvent.setup();
    visit("/");
    await user.click(await screen.findByRole("button", { name: "Submit request" }));
    expect(await screen.findByText("Could not send your request. Try again.")).toBeInTheDocument();
  });
});

describe("submitted page", () => {
  it("handles a missing reference", async () => {
    mockApi(signedOut);
    visit("/submitted");
    expect(await screen.findByText("No reference to show")).toBeInTheDocument();
  });
});

describe("status page", () => {
  async function fill(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText("Reference number"), "IR-2026-00001");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Check status" }));
  }

  it("requires both fields", async () => {
    mockApi(signedOut);
    const user = userEvent.setup();
    visit("/status");
    await user.click(await screen.findByRole("button", { name: "Check status" }));
    expect(await screen.findByText("Enter your reference number")).toBeInTheDocument();
    expect(screen.getByText("Enter your email address")).toBeInTheDocument();
  });

  it("shows subject, status, dates and the response", async () => {
    mockApi({
      ...signedOut,
      "POST /api/status": {
        body: {
          subject: "Council budget",
          status: "answered",
          createdAt: "2026-03-01T10:00:00.000Z",
          updatedAt: "2026-03-02T10:00:00.000Z",
          response: "Attached.",
        },
      },
    });
    const user = userEvent.setup();
    visit("/status");
    await fill(user);
    expect(await screen.findByText("Council budget")).toBeInTheDocument();
    expect(screen.getByText("Answered")).toBeInTheDocument();
    expect(screen.getByText("Attached.")).toBeInTheDocument();
    expect(screen.getByText("Submitted")).toBeInTheDocument();
  });

  it("omits the response when there is none", async () => {
    mockApi({
      ...signedOut,
      "POST /api/status": {
        body: { subject: "Council budget", status: "new", createdAt: "2026-03-01T10:00:00.000Z", updatedAt: "2026-03-01T10:00:00.000Z" },
      },
    });
    const user = userEvent.setup();
    visit("/status");
    await fill(user);
    expect(await screen.findByText("New")).toBeInTheDocument();
    expect(screen.queryByText("Response")).not.toBeInTheDocument();
  });

  it("shows the exact not-found message", async () => {
    mockApi({ ...signedOut, "POST /api/status": { status: 404, body: { message: "We found no request with these details." } } });
    const user = userEvent.setup();
    visit("/status");
    await fill(user);
    expect(await screen.findByText("We found no request with these details.")).toBeInTheDocument();
  });

  it("shows field errors from a 422", async () => {
    mockApi({ ...signedOut, "POST /api/status": { status: 422, body: { errors: { email: "Enter a valid email address" } } } });
    const user = userEvent.setup();
    visit("/status");
    await fill(user);
    await waitFor(() => expect(screen.getByText("Enter a valid email address")).toBeInTheDocument());
  });

  it("shows an error state when the server fails", async () => {
    mockApi({ ...signedOut, "POST /api/status": { status: 500, body: { error: "Boom" } } });
    const user = userEvent.setup();
    visit("/status");
    await fill(user);
    expect(await screen.findByText("Could not check your request. Try again.")).toBeInTheDocument();
  });
});
