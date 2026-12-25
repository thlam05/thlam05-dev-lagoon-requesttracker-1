import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { toast } from "sonner";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "@/components/theme-provider";
import { stubMatchMedia } from "@/test/match-media";
import BookingsExample from "./BookingsExample";
import DashboardExample from "./DashboardExample";
import DetailExample from "./DetailExample";
import ExampleRoutes from "./ExampleRoutes";
import ExamplesIndex from "./ExamplesIndex";
import FormExample from "./FormExample";
import LandingExample from "./LandingExample";
import ListExample from "./ListExample";
import LoginExample from "./LoginExample";
import ProfileExample from "./ProfileExample";
import SettingsExample from "./SettingsExample";
import ShopExample from "./ShopExample";
import { customers, monthlyRevenue, sampleQuery } from "./data";
import { businessNav, consumerNav, sampleUser, siteNav } from "./routes";
import { StatusBadge } from "./status-badge";

function renderAt(ui: ReactElement, path = "/examples") {
  const { hook } = memoryLocation({ path });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <Router hook={hook}>{ui}</Router>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

beforeEach(() => {
  stubMatchMedia(false);
  window.history.pushState({}, "", "/");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sample data and navigation", () => {
  it("exposes the sample records", () => {
    expect(customers).toHaveLength(8);
    expect(monthlyRevenue).toHaveLength(6);
  });

  it("lists navigation entries that point at example pages", () => {
    const hrefs = [...businessNav.flatMap((g) => g.items), ...consumerNav, ...siteNav].map((i) => i.href);
    expect(hrefs.every((h) => h.startsWith("/examples"))).toBe(true);
    expect(sampleUser.user.name).toBe("Lan Pham");
    expect(() => sampleUser.onSignOut?.()).not.toThrow();
  });

  it("sampleQuery resolves, empties, rejects or never settles depending on ?state", async () => {
    await expect(sampleQuery(customers)()).resolves.toHaveLength(8);

    window.history.pushState({}, "", "/?state=empty");
    await expect(sampleQuery(customers)()).resolves.toEqual([]);

    window.history.pushState({}, "", "/?state=error");
    await expect(sampleQuery(customers)()).rejects.toThrow("The server did not answer");

    window.history.pushState({}, "", "/?state=loading");
    const settled = vi.fn();
    void sampleQuery(customers)().then(settled, settled);
    await new Promise((r) => setTimeout(r, 450));
    expect(settled).not.toHaveBeenCalled();
  });

  it("StatusBadge capitalises each status", () => {
    render(
      <>
        <StatusBadge status="active" />
        <StatusBadge status="trial" />
        <StatusBadge status="paused" />
      </>,
    );
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Trial")).toBeInTheDocument();
    expect(screen.getByText("Paused")).toBeInTheDocument();
  });
});

describe("ExamplesIndex", () => {
  it("links to every example page, grouped by layout", () => {
    renderAt(<ExamplesIndex />);
    expect(screen.getByRole("heading", { name: "Example pages" })).toBeInTheDocument();
    for (const layout of ["Sidebar", "Top bar", "Website", "Centred"]) {
      expect(screen.getByRole("heading", { name: `${layout} layout` })).toBeInTheDocument();
    }
    expect(screen.getAllByRole("link")).toHaveLength(9);
    expect(screen.getByRole("link", { name: /Detail/ })).toHaveAttribute("href", "/examples/list/c-102");
  });
});

describe("DashboardExample", () => {
  it("shows the stat cards, the chart card and the top customers", () => {
    renderAt(<DashboardExample />);
    expect(screen.getByRole("heading", { name: "Overview" })).toBeInTheDocument();
    expect(screen.getByText("Monthly revenue")).toBeInTheDocument();
    expect(screen.getByText("+10% from last month")).toBeInTheDocument();
    expect(screen.getByText("+2 this month")).toBeInTheDocument();
    expect(screen.getByText("+4 from last month")).toBeInTheDocument();
    expect(screen.getByText("June to November")).toBeInTheDocument();
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(5);
    expect(within(rows[1]!).getByText("Kwame Mensah")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /All/ })).toHaveAttribute("href", "/examples/list");
  });
});

describe("ListExample", () => {
  it("shows a loading state and then the customers", async () => {
    renderAt(<ListExample />, "/examples/list");
    expect(screen.getByRole("status", { name: "Loading customers" })).toBeInTheDocument();
    expect(await screen.findByText("Lan Pham")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(customers.length + 1);
  });

  it("filters by search text and offers to clear the filters", async () => {
    const user = userEvent.setup();
    renderAt(<ListExample />, "/examples/list");
    await screen.findByText("Lan Pham");

    await user.type(screen.getByRole("textbox", { name: "Search customers" }), "marcus");
    expect(screen.getByText("Marcus Webb")).toBeInTheDocument();
    expect(screen.queryByText("Lan Pham")).not.toBeInTheDocument();

    await user.clear(screen.getByRole("textbox", { name: "Search customers" }));
    await user.type(screen.getByRole("textbox", { name: "Search customers" }), "zzzz");
    expect(screen.getByText("No customers match")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(await screen.findByText("Lan Pham")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Search customers" })).toHaveValue("");
  });

  it("filters by status", async () => {
    const user = userEvent.setup();
    renderAt(<ListExample />, "/examples/list");
    await screen.findByText("Lan Pham");

    await user.click(screen.getByRole("combobox", { name: "Filter by status" }));
    await user.click(await screen.findByRole("option", { name: "Trial" }));
    expect(screen.getByText("Aiko Tanaka")).toBeInTheDocument();
    expect(screen.queryByText("Lan Pham")).not.toBeInTheDocument();
  });

  it("opens a row menu with the row actions", async () => {
    const user = userEvent.setup();
    renderAt(<ListExample />, "/examples/list");
    await screen.findByText("Lan Pham");

    await user.click(screen.getByRole("button", { name: "Actions for Lan Pham" }));
    expect(await screen.findByRole("menuitem", { name: "View" })).toHaveAttribute("href", "/examples/list/c-101");
    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Delete" })).toBeInTheDocument();
  });

  it("shows the empty state when there are no customers", async () => {
    window.history.pushState({}, "", "/?state=empty");
    renderAt(<ListExample />, "/examples/list");
    expect(await screen.findByText("No customers yet")).toBeInTheDocument();
    expect(screen.getByText("Customers appear here when they sign up or you add one.")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Add customer" })).toHaveLength(2);
  });

  it("shows the error state and retries", async () => {
    const user = userEvent.setup();
    window.history.pushState({}, "", "/?state=error");
    renderAt(<ListExample />, "/examples/list");
    expect(await screen.findByText("The server did not answer. Check your connection and try again.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
  });

  it("stays on the loading state when asked to", () => {
    window.history.pushState({}, "", "/?state=loading");
    renderAt(<ListExample />, "/examples/list");
    expect(screen.getByRole("status", { name: "Loading customers" })).toBeInTheDocument();
  });
});

describe("DetailExample", () => {
  it("shows the customer facts", () => {
    renderAt(<DetailExample id="c-102" />, "/examples/list/c-102");
    expect(screen.getByRole("heading", { name: "Marcus Webb" })).toBeInTheDocument();
    expect(screen.getByText("Plan")).toBeInTheDocument();
    expect(screen.getByText("Business")).toBeInTheDocument();
    expect(screen.getByText("48")).toBeInTheDocument();
    expect(screen.getByText("MW")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Customers" })).toHaveAttribute("href", "/examples/list");
  });

  it("says so when the customer does not exist", () => {
    renderAt(<DetailExample id="c-999" />, "/examples/list/c-999");
    expect(screen.getByText("Customer not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to customers" })).toHaveAttribute("href", "/examples/list");
  });

  it("confirms before deleting", async () => {
    const user = userEvent.setup();
    const success = vi.spyOn(toast, "success").mockReturnValue(1);
    renderAt(<DetailExample id="c-102" />, "/examples/list/c-102");

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Delete Marcus Webb?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Keep customer" }));
    expect(success).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(await screen.findByRole("button", { name: "Delete customer" }));
    expect(success).toHaveBeenCalledWith("Marcus Webb deleted");
  });
});

describe("FormExample", () => {
  it("shows errors under the fields when submitted empty", async () => {
    const user = userEvent.setup();
    renderAt(<FormExample />, "/examples/form");
    await user.click(screen.getByRole("button", { name: "Add customer" }));
    expect(await screen.findByText("Enter at least 2 characters.")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
  });

  it("submits a valid customer and resets the form", async () => {
    const user = userEvent.setup();
    const success = vi.spyOn(toast, "success").mockReturnValue(1);
    renderAt(<FormExample />, "/examples/form");

    await user.type(screen.getByLabelText("Full name"), "Jo Park");
    await user.type(screen.getByLabelText("Email"), "jo@example.com");
    await user.click(screen.getByRole("combobox", { name: "Plan" }));
    await user.click(await screen.findByRole("option", { name: /Team/ }));
    await user.type(screen.getByLabelText("Notes"), "Met at a trade show");
    await user.click(screen.getByRole("checkbox", { name: "Email the invite now" }));
    expect(screen.getByRole("checkbox", { name: "Email the invite now" })).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: "Add customer" }));
    await waitFor(() => expect(success).toHaveBeenCalledWith("Jo Park was added", { description: "Plan: Team" }), {
      timeout: 3000,
    });
    await waitFor(() => expect(screen.getByLabelText("Full name")).toHaveValue(""));
  });

  it("clears the form on Cancel", async () => {
    const user = userEvent.setup();
    renderAt(<FormExample />, "/examples/form");
    await user.type(screen.getByLabelText("Full name"), "Jo Park");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("Full name")).toHaveValue("");
  });
});

describe("SettingsExample", () => {
  it("saves the workspace card", async () => {
    const user = userEvent.setup();
    const success = vi.spyOn(toast, "success").mockReturnValue(1);
    renderAt(<SettingsExample />, "/examples/settings");
    expect(screen.getByLabelText("Workspace name")).toHaveValue("Hoa Lan Studio");
    expect(screen.getByLabelText("Billing email")).toHaveValue("billing@hoalanstudio.vn");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(success).toHaveBeenCalledWith("Workspace saved");
  });

  it("switches to notifications, toggles a row and saves", async () => {
    const user = userEvent.setup();
    const success = vi.spyOn(toast, "success").mockReturnValue(1);
    renderAt(<SettingsExample />, "/examples/settings");
    await user.click(screen.getByRole("tab", { name: "Notifications" }));

    expect(await screen.findByRole("switch", { name: "New sign-ups" })).toBeChecked();
    const weekly = screen.getByRole("switch", { name: "Weekly summary" });
    expect(weekly).not.toBeChecked();
    await user.click(weekly);
    expect(weekly).toBeChecked();

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(success).toHaveBeenCalledWith("Notification settings saved");
  });
});

describe("BookingsExample", () => {
  it("lists upcoming classes and an empty past tab", async () => {
    const user = userEvent.setup();
    renderAt(<BookingsExample />, "/examples/bookings");
    expect(screen.getByRole("heading", { name: "Your bookings" })).toBeInTheDocument();
    expect(screen.getByText("Vinyasa flow")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Book a class" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Past" }));
    expect(await screen.findByText("No past classes yet")).toBeInTheDocument();
  });
});

describe("ProfileExample", () => {
  it("shows the member and the menu rows", () => {
    renderAt(<ProfileExample />, "/examples/profile");
    expect(screen.getByRole("heading", { name: "Lan Pham" })).toBeInTheDocument();
    expect(screen.getByText("Member since March 2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Class pass and payments/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Reminders/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});

describe("LandingExample", () => {
  it("renders the hero, features, pricing and closing call to action", () => {
    renderAt(<LandingExample />, "/examples/landing");
    expect(
      screen.getByRole("heading", { level: 1, name: "Fill every class without the back-and-forth" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Book in two taps" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Simple pricing" })).toBeInTheDocument();
    expect(screen.getByText("Most popular")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose Studio" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose Solo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ready for a fuller timetable?" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Start free trial" }).length).toBeGreaterThan(1);
  });
});

describe("ShopExample", () => {
  it("filters products by category", async () => {
    const user = userEvent.setup();
    renderAt(<ShopExample />, "/examples/shop");
    expect(screen.getAllByRole("button", { name: "Add to cart" })).toHaveLength(6);

    await user.click(screen.getByRole("radio", { name: "Clothing" }));
    expect(screen.getAllByRole("button", { name: "Add to cart" })).toHaveLength(2);
    expect(screen.getByText("Studio tee")).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Clothing" }));
    expect(screen.getAllByRole("button", { name: "Add to cart" })).toHaveLength(2);

    await user.click(screen.getByRole("radio", { name: "All" }));
    expect(screen.getAllByRole("button", { name: "Add to cart" })).toHaveLength(6);
  });

  it("adds a product to the cart", async () => {
    const user = userEvent.setup();
    const success = vi.spyOn(toast, "success").mockReturnValue(1);
    renderAt(<ShopExample />, "/examples/shop");
    await user.click(screen.getAllByRole("button", { name: "Add to cart" })[0]!);
    expect(success).toHaveBeenCalledWith("Cork yoga block added to cart");
  });
});

describe("LoginExample", () => {
  it("renders the sign-in form and swallows the submit", async () => {
    const user = userEvent.setup();
    renderAt(<LoginExample />, "/examples/login");
    expect(screen.getByText("Welcome back")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Email"), "lan@example.com");
    await user.type(screen.getByLabelText("Password"), "not-a-real-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByLabelText("Email")).toHaveValue("lan@example.com");
  });
});

describe("ExampleRoutes", () => {
  it.each([
    ["/examples", "Example pages"],
    ["/examples/dashboard", "Overview"],
    ["/examples/list", "Customers"],
    ["/examples/list/c-103", "Aiko Tanaka"],
    ["/examples/form", "Add customer"],
    ["/examples/settings", "Settings"],
    ["/examples/bookings", "Your bookings"],
    ["/examples/profile", "Lan Pham"],
    ["/examples/landing", "Simple pricing"],
    ["/examples/shop", "Shop"],
  ])("renders %s", async (path, name) => {
    renderAt(<ExampleRoutes />, path);
    expect(await screen.findByRole("heading", { name })).toBeInTheDocument();
  });

  it("renders the sign-in example", () => {
    renderAt(<ExampleRoutes />, "/examples/login");
    expect(screen.getByText("Welcome back")).toBeInTheDocument();
  });

  it("navigates from the list to a customer", async () => {
    const user = userEvent.setup();
    renderAt(<ExampleRoutes />, "/examples/list");
    await user.click(await screen.findByRole("link", { name: "Lan Pham" }));
    expect(await screen.findByRole("heading", { name: "Lan Pham" })).toBeInTheDocument();
    expect(screen.getByText("Account")).toBeInTheDocument();
  });
});
