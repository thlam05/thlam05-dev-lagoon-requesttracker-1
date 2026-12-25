import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Home } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "@/test/match-media";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "./sidebar";

beforeEach(() => {
  stubMatchMedia(false);
  window.innerWidth = 1024;
  document.cookie = "sidebar_state=; max-age=0; path=/";
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function State() {
  const { state, open, openMobile, isMobile } = useSidebar();
  return <p data-testid="state">{`${state}|${open}|${openMobile}|${isMobile}`}</p>;
}

function Full({ collapsible, side, variant }: { collapsible?: "offcanvas" | "icon" | "none"; side?: "left" | "right"; variant?: "sidebar" | "floating" | "inset" }) {
  return (
    <SidebarProvider>
      <Sidebar collapsible={collapsible} side={side} variant={variant}>
        <SidebarHeader>Head</SidebarHeader>
        <SidebarInput aria-label="Filter" />
        <SidebarSeparator />
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Group</SidebarGroupLabel>
            <SidebarGroupAction aria-label="Add group">+</SidebarGroupAction>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive tooltip="Home tip">
                    <Home /> Home
                  </SidebarMenuButton>
                  <SidebarMenuAction showOnHover aria-label="More">
                    ...
                  </SidebarMenuAction>
                  <SidebarMenuBadge>3</SidebarMenuBadge>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton href="#child" size="sm" isActive>
                        Child
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>Foot</SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset>
        <SidebarTrigger />
        <State />
      </SidebarInset>
    </SidebarProvider>
  );
}

describe("SidebarProvider on desktop", () => {
  it("renders every part and toggles from the trigger, persisting a cookie", async () => {
    render(<Full />);
    expect(screen.getByText("Head")).toBeInTheDocument();
    expect(screen.getByLabelText("Filter")).toBeInTheDocument();
    expect(screen.getByText("Group")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add group" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Home/ })).toHaveAttribute("data-active", "true");
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Child" })).toHaveAttribute("data-size", "sm");
    expect(screen.getByText("Foot")).toBeInTheDocument();
    expect(screen.getByTestId("state")).toHaveTextContent("expanded|true|false|false");

    await userEvent.click(document.querySelector("[data-slot=sidebar-trigger]") as HTMLElement);
    expect(screen.getByTestId("state")).toHaveTextContent("collapsed|false|false|false");
    expect(document.cookie).toContain("sidebar_state=false");
  });

  it("toggles from the rail and the keyboard shortcut", async () => {
    render(<Full collapsible="icon" side="right" variant="floating" />);
    await userEvent.click(screen.getByTitle("Toggle Sidebar"));
    expect(screen.getByTestId("state")).toHaveTextContent("collapsed");

    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(screen.getByTestId("state")).toHaveTextContent("expanded");
    fireEvent.keyDown(window, { key: "b", metaKey: true });
    expect(screen.getByTestId("state")).toHaveTextContent("collapsed");
    fireEvent.keyDown(window, { key: "b" });
    fireEvent.keyDown(window, { key: "x", ctrlKey: true });
    expect(screen.getByTestId("state")).toHaveTextContent("collapsed");
  });

  it("supports the inset variant on the left and a non-collapsible sidebar", () => {
    const { unmount } = render(<Full variant="inset" />);
    expect(document.querySelector("[data-variant=inset]")).not.toBeNull();
    unmount();

    render(<Full collapsible="none" />);
    expect(document.querySelector("[data-slot=sidebar]")).not.toHaveAttribute("data-state");
    expect(screen.getByText("Head")).toBeInTheDocument();
  });

  it("can be controlled from outside and starts closed with defaultOpen=false", async () => {
    const onOpenChange = vi.fn();
    const { unmount } = render(
      <SidebarProvider open={false} onOpenChange={onOpenChange}>
        <SidebarTrigger onClick={() => undefined} />
        <State />
      </SidebarProvider>,
    );
    expect(screen.getByTestId("state")).toHaveTextContent("collapsed");
    await userEvent.click(screen.getByRole("button"));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    unmount();

    render(
      <SidebarProvider defaultOpen={false} className="custom" style={{ color: "red" }}>
        <State />
      </SidebarProvider>,
    );
    expect(screen.getByTestId("state")).toHaveTextContent("collapsed|false");
  });

  it("calls a trigger's own onClick as well as toggling", async () => {
    const onClick = vi.fn();
    render(
      <SidebarProvider>
        <SidebarTrigger onClick={onClick} />
        <State />
      </SidebarProvider>,
    );
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByTestId("state")).toHaveTextContent("collapsed");
  });

  it("throws when used outside a provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => render(<State />)).toThrow("useSidebar must be used within a SidebarProvider.");
    spy.mockRestore();
  });
});

describe("Sidebar menu parts", () => {
  it("renders buttons in their variants, sizes and as child elements", () => {
    render(
      <SidebarProvider>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton variant="outline" size="lg">
              Plain
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton size="sm" asChild tooltip={{ children: "Object tip" }}>
              <a href="#x">Anchor</a>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuAction asChild>
              <a href="#act">Act</a>
            </SidebarMenuAction>
            <SidebarGroupLabel asChild>
              <h2>Label heading</h2>
            </SidebarGroupLabel>
            <SidebarGroupAction asChild>
              <a href="#ga">Group act</a>
            </SidebarGroupAction>
            <SidebarMenuSubButton asChild>
              <a href="#sub">Sub link</a>
            </SidebarMenuSubButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarProvider>,
    );
    expect(screen.getByRole("button", { name: "Plain" })).toHaveAttribute("data-size", "lg");
    expect(screen.getByRole("link", { name: "Anchor" })).toHaveAttribute("data-size", "sm");
    expect(screen.getByRole("link", { name: "Act" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Label heading" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Group act" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sub link" })).toHaveAttribute("data-size", "md");
  });

  it("shows a tooltip when the sidebar is collapsed", async () => {
    render(
      <SidebarProvider defaultOpen={false}>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Collapsed tip">Item</SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarProvider>,
    );
    await userEvent.hover(screen.getByRole("button", { name: "Item" }));
    expect((await screen.findAllByText("Collapsed tip")).length).toBeGreaterThan(0);
  });

  it("renders menu skeletons with and without an icon", () => {
    const { container } = render(
      <>
        <SidebarMenuSkeleton />
        <SidebarMenuSkeleton showIcon />
      </>,
    );
    expect(container.querySelectorAll("[data-sidebar=menu-skeleton-text]")).toHaveLength(2);
    expect(container.querySelectorAll("[data-sidebar=menu-skeleton-icon]")).toHaveLength(1);
  });
});

describe("SidebarProvider on a phone", () => {
  it("keeps the sidebar in a sheet that the trigger opens and the shortcut closes", async () => {
    stubMatchMedia(true);
    window.innerWidth = 400;
    render(<Full />);
    expect(screen.getByTestId("state")).toHaveTextContent("expanded|true|false|true");
    expect(screen.queryByText("Head")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
    expect(await screen.findByText("Head")).toBeInTheDocument();
    expect(screen.getByText("Displays the mobile sidebar.")).toBeInTheDocument();
    expect(screen.getByTestId("state")).toHaveTextContent("true|true");

    act(() => {
      fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    });
    expect(screen.getByTestId("state")).toHaveTextContent("expanded|true|false|true");
  });
});
