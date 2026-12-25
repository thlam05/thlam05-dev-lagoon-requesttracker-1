import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Brand } from "./brand";
import { CenteredLayout } from "./centered-layout";
import { PageHeader } from "./page-header";

describe("Brand", () => {
  it("links the app name to the home page", () => {
    render(<Brand className="extra" />);
    const link = screen.getByRole("link", { name: "Lagoon Request Tracker" });
    expect(link).toHaveAttribute("href", "/");
    expect(link).toHaveClass("extra");
  });
});

describe("CenteredLayout", () => {
  it("renders the brand and children in a narrow column", () => {
    render(
      <CenteredLayout>
        <p>Task</p>
      </CenteredLayout>,
    );
    expect(screen.getByRole("link", { name: "Lagoon Request Tracker" })).toBeInTheDocument();
    expect(screen.getByText("Task").parentElement).toHaveClass("max-w-sm");
  });

  it("uses a wider column when asked", () => {
    render(
      <CenteredLayout wide>
        <p>Task</p>
      </CenteredLayout>,
    );
    expect(screen.getByText("Task").parentElement).toHaveClass("max-w-xl");
  });
});

describe("PageHeader", () => {
  it("renders only the title by default", () => {
    render(<PageHeader title="Requests" />);
    expect(screen.getByRole("heading", { name: "Requests" })).toBeInTheDocument();
    expect(document.querySelector("p")).toBeNull();
  });

  it("renders the description and actions", () => {
    render(<PageHeader title="Officers" description="Manage accounts" actions={<button>Add officer</button>} />);
    expect(screen.getByText("Manage accounts")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add officer" })).toBeInTheDocument();
  });
});
