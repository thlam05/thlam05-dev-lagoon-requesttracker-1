import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { SidebarProvider } from "@/components/ui/sidebar";
import { stubMatchMedia } from "@/test/match-media";
import { SidebarUserMenu, TopBarUserMenu } from "./user-menu";

beforeEach(() => {
  stubMatchMedia(false);
  window.innerWidth = 1024;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("TopBarUserMenu", () => {
  it("shows initials on the trigger and the email in the open menu", async () => {
    render(<TopBarUserMenu user={{ name: "Olivia Officer", email: "o@example.com", role: "officer" }} />);
    const trigger = screen.getByRole("button", { name: "Account: Olivia Officer" });
    expect(trigger).toHaveTextContent("OO");
    await userEvent.click(trigger);
    expect(await screen.findByText("o@example.com")).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Sign out" })).not.toBeInTheDocument();
  });

  it("falls back to the role, then to nothing, under the name", async () => {
    const { unmount } = render(<TopBarUserMenu user={{ name: "Ada", role: "administrator" }} />);
    await userEvent.click(screen.getByRole("button", { name: "Account: Ada" }));
    expect(await screen.findByText("administrator")).toBeInTheDocument();
    unmount();

    render(<TopBarUserMenu user={{ name: "   " }} />);
    expect(screen.getByRole("button", { name: /Account:/ })).toHaveTextContent("?");
  });

  it("renders extra items and a Sign out that calls back", async () => {
    const onSignOut = vi.fn();
    render(
      <TopBarUserMenu user={{ name: "Olivia Officer" }} onSignOut={onSignOut}>
        <DropdownMenuItem>Settings</DropdownMenuItem>
      </TopBarUserMenu>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Account: Olivia Officer" }));
    expect(await screen.findByRole("menuitem", { name: "Settings" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });
});

describe("SidebarUserMenu", () => {
  it("opens a menu from the foot of the sidebar", async () => {
    const onSignOut = vi.fn();
    render(
      <SidebarProvider>
        <SidebarUserMenu user={{ name: "Olivia Officer", email: "o@example.com" }} onSignOut={onSignOut} />
      </SidebarProvider>,
    );
    await userEvent.click(screen.getByTestId("user-menu"));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it("opens below the trigger on a phone", async () => {
    stubMatchMedia(true);
    window.innerWidth = 400;
    render(
      <SidebarProvider>
        <SidebarUserMenu user={{ name: "Ada" }} />
      </SidebarProvider>,
    );
    await userEvent.click(screen.getByTestId("user-menu"));
    expect(await screen.findByRole("menu")).toBeInTheDocument();
  });
});
