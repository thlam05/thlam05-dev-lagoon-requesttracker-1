import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "@/test/match-media";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "./carousel";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxSeparator,
  ComboboxTrigger,
  ComboboxValue,
  useComboboxAnchor,
} from "./combobox";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "./command";
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "./context-menu";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "./drawer";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "./hover-card";
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarLabel,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from "./menubar";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "./navigation-menu";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "./popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./select";

class IntersectionObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

const escaped: string[] = [];

function recordEscape(event: Event) {
  const failure = event as ErrorEvent & PromiseRejectionEvent;
  const cause: unknown = failure.error ?? failure.reason ?? failure.message;
  const frames =
    cause instanceof Error
      ? (cause.stack ?? "")
          .split("\n")
          .filter((line) => line.trim().startsWith("at "))
          .slice(0, 3)
          .map((line) => line.trim().replace(/\(.*[\\/]([^\\/]+:\d+):\d+\)/, "($1)"))
      : [];
  escaped.push(`${event.type}: ${String(cause)} ${frames.join(" ; ")}`.trim());
}

beforeEach(() => {
  escaped.length = 0;
  window.addEventListener("error", recordEscape);
  window.addEventListener("unhandledrejection", recordEscape);
  stubMatchMedia(false);
  vi.stubGlobal("IntersectionObserver", IntersectionObserverStub);
});

afterEach(async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  window.removeEventListener("error", recordEscape);
  window.removeEventListener("unhandledrejection", recordEscape);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (escaped.length > 0) {
    throw new Error("ESCAPED: " + escaped.join(" | ").replace(/\s+/g, " "));
  }
});

describe("ContextMenu", () => {
  it("opens on right click and drives every item kind", async () => {
    const onItem = vi.fn();
    const onChecked = vi.fn();
    const onRadio = vi.fn();
    render(
      <ContextMenu>
        <ContextMenuTrigger>Right click me</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuLabel inset>Actions</ContextMenuLabel>
          <ContextMenuGroup>
            <ContextMenuItem onSelect={onItem}>
              Rename <ContextMenuShortcut>F2</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem inset variant="destructive">
              Delete
            </ContextMenuItem>
          </ContextMenuGroup>
          <ContextMenuSeparator />
          <ContextMenuCheckboxItem checked onCheckedChange={onChecked}>
            Pinned
          </ContextMenuCheckboxItem>
          <ContextMenuRadioGroup value="a" onValueChange={onRadio}>
            <ContextMenuRadioItem value="a">Option A</ContextMenuRadioItem>
            <ContextMenuRadioItem value="b">Option B</ContextMenuRadioItem>
          </ContextMenuRadioGroup>
          <ContextMenuSub>
            <ContextMenuSubTrigger inset>More</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem>Nested</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        </ContextMenuContent>
      </ContextMenu>,
    );

    fireEvent.contextMenu(screen.getByText("Right click me"));
    expect(await screen.findByText("Actions")).toBeInTheDocument();
    expect(screen.getByText("F2")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveAttribute("data-variant", "destructive");
    await userEvent.click(screen.getByRole("menuitem", { name: /Rename/ }));
    expect(onItem).toHaveBeenCalledOnce();

    fireEvent.contextMenu(screen.getByText("Right click me"));
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Pinned" }));
    expect(onChecked).toHaveBeenCalledWith(false);

    fireEvent.contextMenu(screen.getByText("Right click me"));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "Option B" }));
    expect(onRadio).toHaveBeenCalledWith("b");

    fireEvent.contextMenu(screen.getByText("Right click me"));
    await userEvent.click(await screen.findByRole("menuitem", { name: "More" }));
    expect(await screen.findByRole("menuitem", { name: "Nested" })).toBeInTheDocument();
  });
});

describe("Menubar", () => {
  it("opens a menu and drives every item kind", async () => {
    const onItem = vi.fn();
    const onChecked = vi.fn();
    const onRadio = vi.fn();
    render(
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarLabel inset>Document</MenubarLabel>
            <MenubarGroup>
              <MenubarItem onSelect={onItem}>
                New <MenubarShortcut>Ctrl+N</MenubarShortcut>
              </MenubarItem>
              <MenubarItem inset variant="destructive">
                Discard
              </MenubarItem>
            </MenubarGroup>
            <MenubarSeparator />
            <MenubarCheckboxItem checked onCheckedChange={onChecked}>
              Autosave
            </MenubarCheckboxItem>
            <MenubarRadioGroup value="a" onValueChange={onRadio}>
              <MenubarRadioItem value="a">View A</MenubarRadioItem>
              <MenubarRadioItem value="b">View B</MenubarRadioItem>
            </MenubarRadioGroup>
            <MenubarSub>
              <MenubarSubTrigger inset>Export</MenubarSubTrigger>
              <MenubarSubContent>
                <MenubarItem>As PDF</MenubarItem>
              </MenubarSubContent>
            </MenubarSub>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>,
    );

    await userEvent.click(screen.getByRole("menuitem", { name: "File" }));
    expect(await screen.findByText("Document")).toBeInTheDocument();
    expect(screen.getByText("Ctrl+N")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Discard" })).toHaveAttribute("data-variant", "destructive");
    await userEvent.click(screen.getByRole("menuitem", { name: /New/ }));
    expect(onItem).toHaveBeenCalledOnce();

    await userEvent.click(screen.getByRole("menuitem", { name: "File" }));
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Autosave" }));
    expect(onChecked).toHaveBeenCalledWith(false);

    await userEvent.click(screen.getByRole("menuitem", { name: "File" }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "View B" }));
    expect(onRadio).toHaveBeenCalledWith("b");

    await userEvent.click(screen.getByRole("menuitem", { name: "File" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Export" }));
    expect(await screen.findByRole("menuitem", { name: "As PDF" })).toBeInTheDocument();
  });
});

describe("NavigationMenu", () => {
  it("opens a section with the viewport and indicator", async () => {
    render(
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuTrigger>Products</NavigationMenuTrigger>
            <NavigationMenuContent>
              <NavigationMenuLink href="/widgets">Widgets</NavigationMenuLink>
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink href="/docs" className={navigationMenuTriggerStyle()}>
              Docs
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuIndicator />
        </NavigationMenuList>
      </NavigationMenu>,
    );
    expect(document.querySelector("[data-slot='navigation-menu']")).toHaveAttribute("data-viewport", "true");
    await userEvent.click(screen.getByRole("button", { name: /Products/ }));
    expect(await screen.findByRole("link", { name: "Widgets" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Docs" })).toBeInTheDocument();
  });

  it("renders without a viewport when asked", () => {
    render(
      <NavigationMenu viewport={false}>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuLink href="/docs">Docs</NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>,
    );
    expect(document.querySelector("[data-slot='navigation-menu']")).toHaveAttribute("data-viewport", "false");
    expect(document.querySelector("[data-slot='navigation-menu-viewport']")).toBeNull();
  });
});

describe("Popover", () => {
  it("opens from its trigger and renders header parts", async () => {
    render(
      <Popover>
        <PopoverAnchor>
          <PopoverTrigger>Open popover</PopoverTrigger>
        </PopoverAnchor>
        <PopoverContent align="start">
          <PopoverHeader>
            <PopoverTitle>Dimensions</PopoverTitle>
            <PopoverDescription>Set the size.</PopoverDescription>
          </PopoverHeader>
        </PopoverContent>
      </Popover>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open popover" }));
    expect(await screen.findByText("Dimensions")).toBeInTheDocument();
    expect(screen.getByText("Set the size.")).toBeInTheDocument();
    expect(document.querySelector("[data-slot='popover-content']")).toBeInTheDocument();
  });
});

describe("HoverCard", () => {
  it("shows its content on hover", async () => {
    render(
      <HoverCard openDelay={0} closeDelay={0}>
        <HoverCardTrigger href="/profile">@someone</HoverCardTrigger>
        <HoverCardContent>Profile details</HoverCardContent>
      </HoverCard>,
    );
    await userEvent.hover(screen.getByText("@someone"));
    expect(await screen.findByText("Profile details")).toBeInTheDocument();
  });
});

describe("Drawer", () => {
  it("opens from its trigger and closes with a close button", async () => {
    vi.stubGlobal("scrollTo", vi.fn());
    const realGetComputedStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((element: Element, pseudo?: string | null) => {
      const style = realGetComputedStyle(element, pseudo);
      return new Proxy(style, {
        get(target, prop) {
          if (prop === "transform") return "none";
          const value: unknown = Reflect.get(target, prop, target);
          return typeof value === "function" ? value.bind(target) : value;
        },
      });
    });
    const { unmount } = render(
      <Drawer>
        <DrawerTrigger>Open drawer</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Move goal</DrawerTitle>
            <DrawerDescription>Set your daily goal.</DrawerDescription>
          </DrawerHeader>
          <DrawerFooter>
            <DrawerClose>Dismiss</DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open drawer" }));
    expect(await screen.findByText("Move goal")).toBeInTheDocument();
    expect(screen.getByText("Set your daily goal.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(screen.queryByText("Move goal")).not.toBeInTheDocument());
    await new Promise((resolve) => setTimeout(resolve, 700));
    unmount();
  });
});

describe("Command", () => {
  it("filters items, shows the empty state and runs a selection", async () => {
    const onSelect = vi.fn();
    render(
      <Command>
        <CommandInput placeholder="Type a command" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
          <CommandGroup heading="Suggestions">
            <CommandItem onSelect={onSelect}>
              Calendar <CommandShortcut>Ctrl+K</CommandShortcut>
            </CommandItem>
            <CommandItem>Search</CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Settings">
            <CommandItem>Profile</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>,
    );
    expect(screen.getByText("Suggestions")).toBeInTheDocument();
    const input = screen.getByPlaceholderText("Type a command");
    await userEvent.type(input, "zzz");
    expect(await screen.findByText("No results.")).toBeInTheDocument();
    await userEvent.clear(input);
    await userEvent.click(await screen.findByText("Calendar"));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it("renders inside a dialog, with or without the close button", () => {
    const { rerender } = render(
      <CommandDialog open title="Palette" description="Pick one">
        <CommandInput placeholder="Find" />
        <CommandList>
          <CommandItem>Open file</CommandItem>
        </CommandList>
      </CommandDialog>,
    );
    expect(screen.getByText("Open file")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    rerender(
      <CommandDialog open showCloseButton={false} className="extra">
        <CommandInput placeholder="Find" />
        <CommandList>
          <CommandItem>Open file</CommandItem>
        </CommandList>
      </CommandDialog>,
    );
    expect(screen.getByText("Command Palette")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  });
});

const fruits = ["Apple", "Banana", "Cherry"];

describe("Combobox", () => {
  it("opens, filters and selects a single value", async () => {
    const onValueChange = vi.fn();
    render(
      <Combobox items={fruits} onValueChange={onValueChange}>
        <ComboboxInput placeholder="Pick a fruit" showClear />
        <ComboboxContent>
          <ComboboxEmpty>No fruit found.</ComboboxEmpty>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>,
    );
    const input = screen.getByPlaceholderText("Pick a fruit");
    await userEvent.click(input);
    await userEvent.type(input, "Ban");
    await userEvent.click(await screen.findByRole("option", { name: "Banana" }));
    expect(onValueChange).toHaveBeenCalled();
    expect(onValueChange.mock.calls[0][0]).toBe("Banana");
    expect(input).toHaveValue("Banana");
  });

  it("shows the empty message when nothing matches, and supports a disabled input without trigger", async () => {
    render(
      <>
        <Combobox items={fruits}>
          <ComboboxInput placeholder="Search" />
          <ComboboxContent>
            <ComboboxEmpty>No fruit found.</ComboboxEmpty>
            <ComboboxList>
              {(item: string) => (
                <ComboboxItem key={item} value={item}>
                  {item}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        <Combobox items={fruits}>
          <ComboboxInput placeholder="Locked" disabled showTrigger={false} showClear />
        </Combobox>
      </>,
    );
    await userEvent.type(screen.getByPlaceholderText("Search"), "zzz");
    expect(await screen.findByText("No fruit found.")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Locked")).toBeDisabled();
  });

  it("renders groups, labels, separators, collections and a trigger with a value", async () => {
    const groups = [
      { value: "Fruit", items: ["Apple", "Banana"] },
      { value: "Veg", items: ["Carrot"] },
    ];
    render(
      <Combobox items={groups} defaultValue="Apple">
        <ComboboxTrigger>
          <ComboboxValue>{(value: string | null) => value ?? "None"}</ComboboxValue>
        </ComboboxTrigger>
        <ComboboxContent>
          <ComboboxList>
            {(group: { value: string; items: string[] }) => (
              <ComboboxGroup key={group.value} items={group.items}>
                <ComboboxLabel>{group.value}</ComboboxLabel>
                <ComboboxCollection>
                  {(item: string) => (
                    <ComboboxItem key={item} value={item}>
                      {item}
                    </ComboboxItem>
                  )}
                </ComboboxCollection>
                <ComboboxSeparator />
              </ComboboxGroup>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>,
    );
    const trigger = document.querySelector("[data-slot='combobox-trigger']") as HTMLElement;
    expect(trigger).toHaveTextContent("Apple");
    await userEvent.click(trigger);
    expect(await screen.findByText("Veg")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Carrot" })).toBeInTheDocument();
  });

  it("supports multiple selection with chips that can be removed", async () => {
    function Chipped() {
      const anchor = useComboboxAnchor();
      const [value, setValue] = useState<string[]>(["Apple", "Banana"]);
      return (
        <Combobox multiple items={fruits} value={value} onValueChange={setValue}>
          <ComboboxChips ref={anchor}>
            <ComboboxValue>
              {(selected: string[]) => (
                <>
                  {selected.map((item) => (
                    <ComboboxChip key={item}>{item}</ComboboxChip>
                  ))}
                  <ComboboxChip showRemove={false}>Fixed</ComboboxChip>
                  <ComboboxChipsInput placeholder="Add fruit" />
                </>
              )}
            </ComboboxValue>
          </ComboboxChips>
          <ComboboxContent anchor={anchor}>
            <ComboboxList>
              {(item: string) => (
                <ComboboxItem key={item} value={item}>
                  {item}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      );
    }
    render(<Chipped />);
    expect(screen.getByText("Apple")).toBeInTheDocument();
    const removes = document.querySelectorAll("[data-slot='combobox-chip-remove']");
    expect(removes).toHaveLength(2);
    await userEvent.click(removes[0] as HTMLElement);
    await waitFor(() => expect(screen.queryByText("Apple")).not.toBeInTheDocument());
    await userEvent.click(screen.getByPlaceholderText("Add fruit"));
    expect(await screen.findByRole("option", { name: "Cherry" })).toBeInTheDocument();
  });
});

describe("Select", () => {
  it("picks an option from a grouped, item-aligned list", async () => {
    const onValueChange = vi.fn();
    render(
      <Select onValueChange={onValueChange}>
        <SelectTrigger aria-label="Fruit" size="sm">
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Fruits</SelectLabel>
            <SelectItem value="apple">Apple</SelectItem>
            <SelectItem value="banana">Banana</SelectItem>
          </SelectGroup>
          <SelectSeparator />
          <SelectItem value="rock" disabled>
            Rock
          </SelectItem>
        </SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole("combobox", { name: "Fruit" });
    expect(trigger).toHaveAttribute("data-size", "sm");
    expect(screen.getByText("Choose")).toBeInTheDocument();
    await userEvent.click(trigger);
    expect(await screen.findByText("Fruits")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("option", { name: "Banana" }));
    expect(onValueChange).toHaveBeenCalledWith("banana");
    expect(trigger).toHaveTextContent("Banana");
  });

  it("supports popper positioning and a custom align", async () => {
    render(
      <Select defaultValue="apple">
        <SelectTrigger aria-label="Fruit">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" align="start">
          <SelectItem value="apple">Apple</SelectItem>
          <SelectItem value="banana">Banana</SelectItem>
        </SelectContent>
      </Select>,
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Fruit" }));
    expect(await screen.findByRole("option", { name: "Banana" })).toBeInTheDocument();
    expect(document.querySelector("[data-slot='select-content']")).toBeInTheDocument();
  });
});

describe("Carousel", () => {
  it("exposes its api and handles arrow keys and the nav buttons", async () => {
    const setApi = vi.fn<(api: CarouselApi) => void>();
    render(
      <Carousel setApi={setApi} className="w-full">
        <CarouselContent>
          <CarouselItem>One</CarouselItem>
          <CarouselItem>Two</CarouselItem>
          <CarouselItem>Three</CarouselItem>
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>,
    );
    const region = screen.getByRole("region");
    expect(region).toHaveAttribute("aria-roledescription", "carousel");
    expect(screen.getAllByRole("group")).toHaveLength(3);
    await waitFor(() => expect(setApi).toHaveBeenCalled());

    fireEvent.keyDown(region, { key: "ArrowRight" });
    fireEvent.keyDown(region, { key: "ArrowLeft" });
    fireEvent.keyDown(region, { key: "Enter" });
    expect(screen.getByRole("button", { name: "Previous slide" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous slide" }));
  });

  it("lays out vertically and works without setApi", () => {
    render(
      <Carousel orientation="vertical" opts={{ loop: true }}>
        <CarouselContent>
          <CarouselItem>Only</CarouselItem>
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>,
    );
    expect(screen.getByText("Only")).toHaveClass("pt-4");
  });

  it("throws when a part is used outside a Carousel", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<CarouselItem>Lost</CarouselItem>)).toThrow("useCarousel must be used within a <Carousel />");
    spy.mockRestore();
  });
});
