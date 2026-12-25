import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Search } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { EmptyState, ErrorState, LoadingState } from "./states";

describe("LoadingState", () => {
  it("shows five skeleton rows under a Loading status by default", () => {
    render(<LoadingState />);
    const status = screen.getByRole("status", { name: "Loading" });
    expect(status.children).toHaveLength(5);
  });

  it("honours a custom label and row count", () => {
    render(<LoadingState rows={2} label="Loading officers" />);
    expect(screen.getByRole("status", { name: "Loading officers" }).children).toHaveLength(2);
  });
});

describe("ErrorState", () => {
  it("shows the default title and the message without a retry button", () => {
    render(<ErrorState message="Server is down" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.getByText("Server is down")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  it("offers a retry that calls onRetry", async () => {
    const onRetry = vi.fn();
    render(<ErrorState title="Could not load" message="Nope" onRetry={onRetry} />);
    expect(screen.getByText("Could not load")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("EmptyState", () => {
  it("shows only the title when nothing else is given", () => {
    render(<EmptyState title="No requests" />);
    expect(screen.getByText("No requests")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows description, icon and action when given", () => {
    render(
      <EmptyState icon={Search} title="Nothing found" description="Try another search" action={<button>Reset</button>} />,
    );
    expect(screen.getByText("Try another search")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset" })).toBeInTheDocument();
  });
});
