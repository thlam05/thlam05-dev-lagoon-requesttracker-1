import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi, officer } from "@/test/mock-api";
import App from "@/App";

const row = (over: object = {}) => ({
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
  ...over,
});

const me = { "GET /api/auth/me": { body: officer } };

function visit(path: string) {
  window.history.pushState({}, "", path);
  return render(<App />);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("requests list", () => {
  it("shows rows, paging info and links to the detail page", async () => {
    mockApi({
      ...me,
      "GET /api/staff/requests?page=1": { body: { items: [row()], total: 41, page: 1, pageSize: 20 } },
    });
    visit("/requests");
    const tableRow = await screen.findByTestId("request-row-IR-2026-00001");
    expect(within(tableRow).getByRole("link", { name: "IR-2026-00001" })).toHaveAttribute("href", "/requests/IR-2026-00001");
    expect(screen.getByText(/Page 1 of 3/)).toBeInTheDocument();
    expect(screen.getByTestId("request-card-IR-2026-00001")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  });

  it("searches and filters, resetting to page 1", async () => {
    const { calls } = mockApi({
      ...me,
      "GET /api/staff/requests?page=1": { body: { items: [row()], total: 41, page: 1, pageSize: 20 } },
      "GET /api/staff/requests?page=2": { body: { items: [row({ id: 2, reference: "IR-2026-00002" })], total: 41, page: 2, pageSize: 20 } },
      "GET /api/staff/requests?q=road&page=1": { body: { items: [], total: 0, page: 1, pageSize: 20 } },
      "GET /api/staff/requests?q=road&status=closed&page=1": { body: { items: [], total: 0, page: 1, pageSize: 20 } },
    });
    const user = userEvent.setup();
    visit("/requests");
    await screen.findByTestId("request-row-IR-2026-00001");
    await user.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByTestId("request-row-IR-2026-00002");
    await user.click(screen.getByRole("button", { name: "Previous" }));
    await screen.findByTestId("request-row-IR-2026-00001");
    await user.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByTestId("request-row-IR-2026-00002");

    await user.type(screen.getByLabelText("Search requests"), "road");
    expect(await screen.findByText("No requests found")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Status"), "closed");
    await waitFor(() => expect(calls.some((c) => c.key.endsWith("q=road&status=closed&page=1"))).toBe(true));
  });

  it("shows an error with a retry", async () => {
    let fail = true;
    mockApi({
      ...me,
      "GET /api/staff/requests?page=1": () =>
        fail ? { status: 500, body: { error: "Boom" } } : { body: { items: [row()], total: 1, page: 1, pageSize: 20 } },
    });
    const user = userEvent.setup();
    visit("/requests");
    expect(await screen.findByText("Boom")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("request-row-IR-2026-00001")).toBeInTheDocument();
  });
});

describe("request detail", () => {
  const detail = (status: string, extra: object = {}) => ({
    body: {
      request: row({ status, ...extra }),
      history: [{ fromStatus: "new", toStatus: "in_progress", officerName: "Olivia Officer", at: "2026-01-02T10:00:00Z" }],
    },
  });

  it("starts work on a new request", async () => {
    let status = "new";
    const { calls } = mockApi({
      ...me,
      "GET /api/staff/requests/IR-2026-00001": () => detail(status),
      "POST /api/staff/requests/IR-2026-00001/transition": () => {
        status = "in_progress";
        return { body: { request: row({ status }) } };
      },
    });
    const user = userEvent.setup();
    visit("/requests/IR-2026-00001");
    expect(await screen.findByText(/Olivia Officer/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start work" }));
    expect(await screen.findByRole("button", { name: "Save response and mark answered" })).toBeInTheDocument();
    const post = calls.find((c) => c.key.startsWith("POST"))!;
    expect(JSON.parse(String(post.init?.body))).toEqual({ to: "in_progress" });
  });

  it("shows the response field error from a 422", async () => {
    mockApi({
      ...me,
      "GET /api/staff/requests/IR-2026-00001": () => detail("in_progress"),
      "POST /api/staff/requests/IR-2026-00001/transition": { status: 422, body: { errors: { response: "Response is required" } } },
    });
    const user = userEvent.setup();
    visit("/requests/IR-2026-00001");
    await user.click(await screen.findByRole("button", { name: "Save response and mark answered" }));
    expect(await screen.findByText("Response is required")).toBeInTheDocument();
  });

  it("closes from in progress with a reason and shows a closing error", async () => {
    const { calls } = mockApi({
      ...me,
      "GET /api/staff/requests/IR-2026-00001": () => detail("in_progress"),
      "POST /api/staff/requests/IR-2026-00001/transition": (init) =>
        JSON.parse(String(init?.body)).closingReason
          ? { body: { request: row({ status: "closed" }) } }
          : { status: 422, body: { errors: { closingReason: "Choose a closing reason" } } },
    });
    const user = userEvent.setup();
    visit("/requests/IR-2026-00001");
    await user.click(await screen.findByRole("button", { name: "Close request" }));
    expect(await screen.findByText("Choose a closing reason")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Closing reason"), "Duplicate");
    await user.click(screen.getByRole("button", { name: "Close request" }));
    await waitFor(() => expect(calls.filter((c) => c.key.startsWith("POST"))).toHaveLength(2));
    expect(JSON.parse(String(calls.filter((c) => c.key.startsWith("POST"))[1]!.init?.body))).toEqual({
      to: "closed",
      closingReason: "Duplicate",
    });
  });

  it("offers Reopen on a closed request and reports other failures", async () => {
    mockApi({
      ...me,
      "GET /api/staff/requests/IR-2026-00001": () => detail("closed", { closingReason: "Other" }),
      "POST /api/staff/requests/IR-2026-00001/transition": { status: 409, body: { error: "Not allowed" } },
    });
    const user = userEvent.setup();
    visit("/requests/IR-2026-00001");
    expect(await screen.findByText("Closing reason: Other")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reopen" }));
    expect(await screen.findByText("Not allowed")).toBeInTheDocument();
  });

  it("shows an error state for an unknown request", async () => {
    mockApi({ ...me, "GET /api/staff/requests/IR-0": { status: 404, body: { error: "Request not found" } } });
    visit("/requests/IR-0");
    expect(await screen.findByText("Request not found")).toBeInTheDocument();
  });
});
