import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Link, usePathname } from "./router";

function Where() {
  return <p>at {usePathname()}</p>;
}

describe("router", () => {
  it("renders a link with its href and reports the current path", () => {
    window.history.pushState({}, "", "/status");
    render(
      <>
        <Link href="/requests" className="x">
          Requests
        </Link>
        <Where />
      </>,
    );
    expect(screen.getByRole("link", { name: "Requests" })).toHaveAttribute("href", "/requests");
    expect(screen.getByText("at /status")).toBeInTheDocument();
  });
});
