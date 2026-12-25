import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { useForm } from "react-hook-form";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "@/test/match-media";
import { Calendar, CalendarDayButton } from "./calendar";
import {
  ChartContainer,
  ChartLegendContent,
  ChartStyle,
  ChartTooltipContent,
  type ChartConfig,
} from "./chart";
import { Checkbox } from "./checkbox";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "./form";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from "./input-group";
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "./input-otp";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "./pagination";
import { RadioGroup, RadioGroupItem } from "./radio-group";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "./resizable";
import { Slider } from "./slider";
import { Switch } from "./switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";
import { Toggle } from "./toggle";
import { ToggleGroup, ToggleGroupItem } from "./toggle-group";

vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  };
});

beforeEach(() => {
  stubMatchMedia(false);
  // jsdom has no elementFromPoint; input-otp probes it from a timer for its password-manager badge check.
  document.elementFromPoint = () => null;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Calendar", () => {
  const month = new Date(2024, 0, 15);
  const dayButton = (container: HTMLElement, date: Date) =>
    container.querySelector(`button[data-day="${date.toLocaleDateString()}"]`) as HTMLButtonElement;

  it("renders a fixed month and selects a day", async () => {
    const onSelect = vi.fn();
    const { container } = render(
      <Calendar mode="single" defaultMonth={month} selected={month} onSelect={onSelect} />,
    );
    expect(container.querySelector('[data-slot="calendar"]')).toBeInTheDocument();
    expect(screen.getByText("January 2024")).toBeInTheDocument();
    expect(dayButton(container, month)).toHaveAttribute("data-selected-single", "true");

    await userEvent.click(dayButton(container, new Date(2024, 0, 20)));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("navigates months with the previous and next buttons", async () => {
    render(<Calendar mode="single" defaultMonth={month} />);
    await userEvent.click(screen.getByRole("button", { name: /next month/i }));
    expect(screen.getByText("February 2024")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /previous month/i }));
    await userEvent.click(screen.getByRole("button", { name: /previous month/i }));
    expect(screen.getByText("December 2023")).toBeInTheDocument();
  });

  it("marks range start, middle and end and shows week numbers", () => {
    const { container } = render(
      <Calendar
        mode="range"
        defaultMonth={month}
        showWeekNumber
        selected={{ from: new Date(2024, 0, 10), to: new Date(2024, 0, 12) }}
      />,
    );
    expect(dayButton(container, new Date(2024, 0, 10))).toHaveAttribute("data-range-start", "true");
    expect(dayButton(container, new Date(2024, 0, 11))).toHaveAttribute("data-range-middle", "true");
    expect(dayButton(container, new Date(2024, 0, 12))).toHaveAttribute("data-range-end", "true");
    expect(container.querySelectorAll("td .size-\\(--cell-size\\)").length).toBeGreaterThan(0);
  });

  it("renders dropdown captions with custom formatters, class names and components", () => {
    const { container } = render(
      <Calendar
        mode="single"
        captionLayout="dropdown"
        defaultMonth={month}
        startMonth={new Date(2023, 0, 1)}
        endMonth={new Date(2025, 11, 31)}
        showOutsideDays={false}
        buttonVariant="outline"
        className="custom-calendar"
        classNames={{ week: "custom-week" }}
        formatters={{ formatYearDropdown: (date) => `Y${date.getFullYear()}` }}
        components={{ WeekNumber: undefined }}
      />,
    );
    expect(container.querySelector(".custom-calendar")).toBeInTheDocument();
    expect(container.querySelector(".custom-week")).toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(2);
    expect(screen.getByRole("option", { name: "Jan" })).toBeInTheDocument();
  });

  it("focuses a day button when it receives keyboard focus", async () => {
    const { container } = render(<Calendar mode="single" defaultMonth={month} selected={month} />);
    const day = dayButton(container, month);
    await userEvent.click(day);
    await userEvent.keyboard("{ArrowRight}");
    expect(dayButton(container, new Date(2024, 0, 16))).toHaveFocus();
  });

  it("renders CalendarDayButton standalone with an unfocused modifier set", () => {
    const day = { date: month } as ComponentProps<typeof CalendarDayButton>["day"];
    const modifiers = {} as ComponentProps<typeof CalendarDayButton>["modifiers"];
    render(
      <CalendarDayButton day={day} modifiers={modifiers} className="extra">
        15
      </CalendarDayButton>,
    );
    expect(screen.getByRole("button", { name: "15" })).toHaveClass("extra");
  });
});

describe("Chart", () => {
  const config: ChartConfig = {
    desktop: { label: "Desktop", color: "#111111" },
    mobile: { label: "Mobile", theme: { light: "#222222", dark: "#333333" } },
    plain: {},
  };

  function Probe({ children }: { children?: React.ReactNode; width?: number; height?: number }) {
    return <div data-testid="probe">{children}</div>;
  }

  function withChart(node: React.ReactNode, cfg: ChartConfig = config) {
    return render(
      <ChartContainer config={cfg} id="demo" className="extra-chart">
        <Probe>{node}</Probe>
      </ChartContainer>,
    );
  }

  const tip = (props: Record<string, unknown>) => (
    <ChartTooltipContent {...(props as unknown as ComponentProps<typeof ChartTooltipContent>)} />
  );
  const legend = (props: Record<string, unknown>) => (
    <ChartLegendContent {...(props as unknown as ComponentProps<typeof ChartLegendContent>)} />
  );

  it("renders the container with a themed style block", () => {
    const { container } = withChart(null);
    const root = container.querySelector('[data-slot="chart"]');
    expect(root).toHaveAttribute("data-chart", "chart-demo");
    expect(root).toHaveClass("extra-chart");
    const css = container.querySelector("style")?.innerHTML ?? "";
    expect(css).toContain("--color-desktop: #111111;");
    expect(css).toContain("--color-mobile: #222222;");
    expect(css).toContain(".dark [data-chart=chart-demo]");
  });

  it("derives an id when none is given and skips the style for an uncoloured config", () => {
    const { container } = render(
      <ChartContainer config={{ plain: {} }}>
        <Probe />
      </ChartContainer>,
    );
    expect(container.querySelector('[data-slot="chart"]')?.getAttribute("data-chart")).toMatch(/^chart-/);
    expect(container.querySelector("style")).toBeNull();
    const { container: bare } = render(<ChartStyle id="x" config={{}} />);
    expect(bare.firstChild).toBeNull();
  });

  it("throws when a chart part is used outside a container", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(tip({ active: true, payload: [{ name: "a", value: 1 }] }))).toThrow(
      /ChartContainer/,
    );
  });

  it("renders nothing when the tooltip is inactive or empty", () => {
    const { container } = withChart(
      <>
        {tip({ active: false, payload: [{ name: "desktop", value: 1 }] })}
        {tip({ active: true, payload: [] })}
        {tip({ active: true })}
      </>,
    );
    expect(container.querySelector(".min-w-\\[8rem\\]")).toBeNull();
  });

  it("renders tooltip rows with label, config label, dot indicator and formatted numbers", () => {
    withChart(
      tip({
        active: true,
        label: "desktop",
        className: "tip-extra",
        labelClassName: "label-extra",
        payload: [
          { dataKey: "desktop", name: "desktop", value: 1234, color: "#aaa", payload: { fill: "#bbb" } },
          { dataKey: "other", name: "other", value: "text", color: "#ccc" },
          { dataKey: "hidden", name: "hidden", value: 5, type: "none" },
          { dataKey: "nullish", name: "nullish", value: null },
        ],
      }),
    );
    expect(screen.getAllByText("Desktop").length).toBeGreaterThan(0);
    expect(screen.getByText((1234).toLocaleString())).toBeInTheDocument();
    expect(screen.getByText("text")).toBeInTheDocument();
    expect(screen.queryByText("hidden")).not.toBeInTheDocument();
    expect(document.querySelector(".tip-extra")).toBeInTheDocument();
    expect(document.querySelector(".label-extra")).toBeInTheDocument();
  });

  it("supports hidden label, hidden indicator, explicit colour and name/label keys", () => {
    withChart(
      <>
        {tip({
          active: true,
          hideLabel: true,
          hideIndicator: true,
          color: "#123456",
          nameKey: "k",
          payload: [{ name: "n", value: 1, payload: { k: "desktop" } }],
        })}
        {tip({
          active: true,
          labelKey: "lk",
          label: "ignored",
          color: "#123456",
          payload: [{ name: "mobile", dataKey: "mobile", value: 2, lk: "desktop" }],
        })}
      </>,
    );
    expect(screen.getAllByText("Desktop").length).toBeGreaterThan(0);
  });

  it("nests the label for line and dashed indicators with a single series", () => {
    withChart(
      <>
        {tip({
          active: true,
          indicator: "line",
          label: "mobile",
          payload: [{ dataKey: "mobile", name: "mobile", value: 3 }],
        })}
        {tip({
          active: true,
          indicator: "dashed",
          label: "mobile",
          payload: [{ dataKey: "mobile", name: "mobile", value: 4 }],
        })}
      </>,
    );
    expect(screen.getAllByText("Mobile").length).toBeGreaterThanOrEqual(2);
  });

  it("uses a custom label formatter, item formatter and config icon", () => {
    const Icon = () => <svg data-testid="cfg-icon" />;
    withChart(
      <>
        {tip({
          active: true,
          label: "x",
          labelFormatter: (value: unknown) => `fmt:${String(value)}`,
          formatter: (value: unknown, name: string) => <span>{`${name}=${String(value)}`}</span>,
          payload: [{ dataKey: "desktop", name: "desktop", value: 9 }],
        })}
        {tip({
          active: true,
          label: 5,
          payload: [{ dataKey: "iconic", name: "iconic", value: 1 }],
        })}
      </>,
      { desktop: { label: "Desktop" }, iconic: { label: "Iconic", icon: Icon } },
    );
    expect(screen.getByText("fmt:x")).toBeInTheDocument();
    expect(screen.getByText("desktop=9")).toBeInTheDocument();
    expect(screen.getByTestId("cfg-icon")).toBeInTheDocument();
  });

  it("falls back to the series name and a null label when config has no entry", () => {
    withChart(tip({ active: true, payload: [{ name: "unknown", value: 7 }] }), {});
    expect(screen.getByText("unknown")).toBeInTheDocument();
    withChart(tip({ active: true, payload: [{ value: 8 }] }), {});
    expect(screen.getByText("8")).toBeInTheDocument();
  });

  it("renders the legend with labels, icons and swatches", () => {
    const Icon = () => <svg data-testid="legend-icon" />;
    withChart(
      <>
        {legend({
          verticalAlign: "top",
          className: "legend-extra",
          payload: [
            { dataKey: "desktop", color: "#abc", value: "desktop" },
            { dataKey: "hidden", type: "none", color: "#abc", value: "hidden" },
          ],
        })}
        {legend({ payload: [{ dataKey: "iconic", color: "#def", value: "iconic" }] })}
        {legend({ hideIcon: true, payload: [{ dataKey: "iconic", color: "#def", value: "iconic" }] })}
        {legend({ nameKey: "mobile", payload: [{ color: "#def", value: "mobile" }] })}
        {legend({ payload: [] })}
        {legend({})}
      </>,
      {
        ...config,
        iconic: { label: "Iconic", icon: Icon },
      },
    );
    expect(screen.getByText("Desktop")).toBeInTheDocument();
    expect(screen.getAllByText("Iconic")).toHaveLength(2);
    expect(screen.getAllByTestId("legend-icon")).toHaveLength(1);
    expect(screen.getByText("Mobile")).toBeInTheDocument();
    expect(document.querySelector(".legend-extra")).toHaveClass("pb-3");
  });
});

describe("Form", () => {
  type Values = { name: string };

  function Harness({ onValid }: { onValid: (values: Values) => void }) {
    const form = useForm<Values>({ defaultValues: { name: "" } });
    return (
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onValid)}>
          <FormField
            control={form.control}
            name="name"
            rules={{ required: "Name is required" }}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <input {...field} />
                </FormControl>
                <FormDescription>Your display name</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <button type="submit">Save</button>
        </form>
      </Form>
    );
  }

  it("wires label, control and description ids, and shows a validation message", async () => {
    const onValid = vi.fn();
    render(<Harness onValid={onValid} />);
    const input = screen.getByLabelText("Name");
    expect(input).toHaveAttribute("aria-invalid", "false");
    expect(input.getAttribute("aria-describedby")).toBe(
      screen.getByText("Your display name").getAttribute("id"),
    );

    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input.getAttribute("aria-describedby")).toContain(
      screen.getByText("Name is required").getAttribute("id"),
    );
    expect(screen.getByText("Name")).toHaveAttribute("data-error", "true");
    expect(onValid).not.toHaveBeenCalled();

    await userEvent.type(input, "Ada");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onValid).toHaveBeenCalledTimes(1);
    expect(onValid.mock.calls[0]?.[0]).toEqual({ name: "Ada" });
    expect(screen.queryByText("Name is required")).not.toBeInTheDocument();
  });

  it("renders FormMessage children without an error and nothing when empty", () => {
    function Messages() {
      const form = useForm<Values>({ defaultValues: { name: "" } });
      return (
        <Form {...form}>
          <FormField
            control={form.control}
            name="name"
            render={() => (
              <FormItem>
                <FormMessage className="msg">Hint text</FormMessage>
                <FormMessage />
              </FormItem>
            )}
          />
        </Form>
      );
    }
    render(<Messages />);
    expect(screen.getByText("Hint text")).toHaveClass("msg");
    expect(document.querySelectorAll('[data-slot="form-message"]')).toHaveLength(1);
  });
});

describe("InputGroup", () => {
  it("renders addons, text, input and button, and focuses the input when an addon is clicked", async () => {
    const onClick = vi.fn();
    render(
      <InputGroup>
        <InputGroupAddon>
          <InputGroupText>https://</InputGroupText>
        </InputGroupAddon>
        <InputGroupInput aria-label="Host" />
        <InputGroupAddon align="inline-end">
          <InputGroupButton onClick={onClick}>Go</InputGroupButton>
          <InputGroupButton size="icon-sm" variant="outline" type="submit" aria-label="Submit" />
        </InputGroupAddon>
      </InputGroup>,
    );
    expect(document.querySelector('[data-slot="input-group"]')).toHaveAttribute("role", "group");
    const text = screen.getByText("https://");
    await userEvent.click(text);
    expect(screen.getByLabelText("Host")).toHaveFocus();

    await userEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Go" })).toHaveAttribute("type", "button");
    expect(screen.getByRole("button", { name: "Go" })).toHaveAttribute("data-size", "xs");
    expect(screen.getByRole("button", { name: "Submit" })).toHaveAttribute("type", "submit");
    expect(screen.getByRole("button", { name: "Submit" })).toHaveAttribute("data-size", "icon-sm");
  });

  it("supports block alignment and a textarea control", () => {
    render(
      <InputGroup className="grp">
        <InputGroupAddon align="block-start">Notes</InputGroupAddon>
        <InputGroupTextarea aria-label="Body" className="ta" />
      </InputGroup>,
    );
    expect(screen.getByText("Notes")).toHaveAttribute("data-align", "block-start");
    expect(screen.getByLabelText("Body")).toHaveAttribute("data-slot", "input-group-control");
    expect(screen.getByLabelText("Body")).toHaveClass("ta");
  });
});

describe("InputOTP", () => {
  it("fills slots as the user types and shows a separator", async () => {
    const onChange = vi.fn();
    render(
      <InputOTP maxLength={4} onChange={onChange} className="otp" containerClassName="otp-box" aria-label="Code">
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup>
          <InputOTPSlot index={2} className="slot-extra" />
          <InputOTPSlot index={3} />
        </InputOTPGroup>
      </InputOTP>,
    );
    expect(screen.getByRole("separator")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Code"), "12");
    expect(onChange).toHaveBeenLastCalledWith("12");
    const slots = document.querySelectorAll('[data-slot="input-otp-slot"]');
    expect(slots).toHaveLength(4);
    expect(slots[0]).toHaveTextContent("1");
    expect(slots[1]).toHaveTextContent("2");
    expect(slots[2]).toHaveClass("slot-extra");
    expect(slots[2]).toHaveAttribute("data-active", "true");
    expect(document.querySelector(".otp-box")).toBeInTheDocument();
  });
});

describe("Checkbox", () => {
  it("toggles on click and respects disabled", async () => {
    const onCheckedChange = vi.fn();
    render(
      <>
        <Checkbox aria-label="Agree" onCheckedChange={onCheckedChange} className="cb" />
        <Checkbox aria-label="Locked" disabled checked />
      </>,
    );
    const box = screen.getByRole("checkbox", { name: "Agree" });
    expect(box).toHaveAttribute("data-state", "unchecked");
    await userEvent.click(box);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(box).toHaveAttribute("data-state", "checked");
    expect(box).toHaveClass("cb");
    expect(document.querySelector('[data-slot="checkbox-indicator"]')).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: "Locked" }));
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
  });
});

describe("RadioGroup", () => {
  it("selects an item on click and renders the indicator for the checked one", async () => {
    const onValueChange = vi.fn();
    render(
      <RadioGroup defaultValue="a" onValueChange={onValueChange} className="rg">
        <RadioGroupItem value="a" aria-label="Alpha" />
        <RadioGroupItem value="b" aria-label="Beta" className="item-extra" />
      </RadioGroup>,
    );
    expect(screen.getByRole("radio", { name: "Alpha" })).toBeChecked();
    expect(document.querySelectorAll('[data-slot="radio-group-indicator"]')).toHaveLength(1);
    await userEvent.click(screen.getByRole("radio", { name: "Beta" }));
    expect(onValueChange).toHaveBeenCalledWith("b");
    expect(screen.getByRole("radio", { name: "Beta" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Beta" })).toHaveClass("item-extra");
    expect(screen.getByRole("radiogroup")).toHaveClass("rg");
  });
});

describe("Slider", () => {
  it("renders one thumb per default value and changes with the keyboard", async () => {
    const onValueChange = vi.fn();
    render(<Slider defaultValue={[25, 75]} onValueChange={onValueChange} />);
    const thumbs = screen.getAllByRole("slider");
    expect(thumbs).toHaveLength(2);
    thumbs[0]?.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenCalledWith([26, 75]);
  });

  it("uses a controlled value, or falls back to min and max", () => {
    const { unmount } = render(<Slider value={[40]} onValueChange={() => {}} />);
    expect(screen.getAllByRole("slider")).toHaveLength(1);
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "40");
    unmount();
    render(<Slider min={10} max={20} className="sl" />);
    // Radix only exposes the thumb that has a value; the uncontrolled state starts as [min].
    expect(screen.getAllByRole("slider")).toHaveLength(1);
    expect(document.querySelector('[data-slot="slider"]')).toHaveClass("sl");
    expect(document.querySelector('[data-slot="slider-range"]')).toBeInTheDocument();
  });
});

describe("Switch", () => {
  it("toggles and exposes the size", async () => {
    const onCheckedChange = vi.fn();
    render(
      <>
        <Switch aria-label="Wifi" onCheckedChange={onCheckedChange} />
        <Switch aria-label="Tiny" size="sm" />
      </>,
    );
    const wifi = screen.getByRole("switch", { name: "Wifi" });
    expect(wifi).toHaveAttribute("data-size", "default");
    await userEvent.click(wifi);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(wifi).toHaveAttribute("data-state", "checked");
    expect(screen.getByRole("switch", { name: "Tiny" })).toHaveAttribute("data-size", "sm");
    expect(document.querySelectorAll('[data-slot="switch-thumb"]')).toHaveLength(2);
  });
});

describe("Toggle", () => {
  it("toggles pressed state and applies variants", async () => {
    const onPressedChange = vi.fn();
    render(
      <>
        <Toggle aria-label="Bold" onPressedChange={onPressedChange}>
          B
        </Toggle>
        <Toggle aria-label="Italic" variant="outline" size="lg" className="tg">
          I
        </Toggle>
      </>,
    );
    const bold = screen.getByRole("button", { name: "Bold" });
    expect(bold).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(bold);
    expect(onPressedChange).toHaveBeenCalledWith(true);
    expect(bold).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Italic" })).toHaveClass("tg", "h-10");
  });
});

describe("ToggleGroup", () => {
  it("passes group variant and size down and supports single selection", async () => {
    const onValueChange = vi.fn();
    render(
      <ToggleGroup type="single" variant="outline" size="sm" spacing={2} onValueChange={onValueChange}>
        <ToggleGroupItem value="a" aria-label="Left">
          L
        </ToggleGroupItem>
        <ToggleGroupItem value="b" aria-label="Right" variant="default" size="lg">
          R
        </ToggleGroupItem>
      </ToggleGroup>,
    );
    const left = screen.getByRole("radio", { name: "Left" });
    expect(left).toHaveAttribute("data-variant", "outline");
    expect(left).toHaveAttribute("data-size", "sm");
    expect(left).toHaveAttribute("data-spacing", "2");
    expect(screen.getByRole("radio", { name: "Right" })).toHaveAttribute("data-variant", "outline");
    await userEvent.click(left);
    expect(onValueChange).toHaveBeenCalledWith("a");
  });

  it("falls back to item props without group props and supports multiple selection", async () => {
    const onValueChange = vi.fn();
    render(
      <ToggleGroup type="multiple" className="grp" onValueChange={onValueChange}>
        <ToggleGroupItem value="a" aria-label="One" variant="outline" size="lg">
          1
        </ToggleGroupItem>
        <ToggleGroupItem value="b" aria-label="Two">
          2
        </ToggleGroupItem>
      </ToggleGroup>,
    );
    expect(screen.getByRole("button", { name: "One" })).toHaveAttribute("data-variant", "outline");
    expect(screen.getByRole("button", { name: "One" })).toHaveAttribute("data-size", "lg");
    await userEvent.click(screen.getByRole("button", { name: "One" }));
    await userEvent.click(screen.getByRole("button", { name: "Two" }));
    expect(onValueChange).toHaveBeenLastCalledWith(["a", "b"]);
    expect(document.querySelector('[data-slot="toggle-group"]')).toHaveClass("grp");
  });
});

describe("Resizable", () => {
  it("renders panels with a plain and a grip handle", () => {
    render(
      <ResizablePanelGroup orientation="horizontal" className="rpg">
        <ResizablePanel id="left" defaultSize="50%">
          Left pane
        </ResizablePanel>
        <ResizableHandle id="plain" />
        <ResizablePanel id="mid" defaultSize="25%">
          Middle pane
        </ResizablePanel>
        <ResizableHandle id="grip" withHandle className="rh" />
        <ResizablePanel id="right" defaultSize="25%">
          Right pane
        </ResizablePanel>
      </ResizablePanelGroup>,
    );
    expect(screen.getByText("Left pane")).toBeInTheDocument();
    expect(document.querySelector('[data-slot="resizable-panel-group"]')).toHaveClass("rpg");
    const handles = document.querySelectorAll('[data-slot="resizable-handle"]');
    expect(handles).toHaveLength(2);
    expect(handles[1]).toHaveClass("rh");
    expect(handles[0]?.querySelector("svg")).toBeNull();
    expect(handles[1]?.querySelector("svg")).not.toBeNull();
  });
});

describe("Pagination", () => {
  it("renders links, active state, previous, next and ellipsis", () => {
    render(
      <Pagination className="pg">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious href="#prev" className="prev" />
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="#1">1</PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="#2" isActive size="sm">
              2
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext href="#next" className="next" />
          </PaginationItem>
        </PaginationContent>
      </Pagination>,
    );
    expect(screen.getByRole("navigation", { name: "pagination" })).toHaveClass("pg");
    expect(screen.getByRole("link", { name: "2" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "2" })).toHaveAttribute("data-active", "true");
    expect(screen.getByRole("link", { name: "1" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Go to previous page" })).toHaveClass("prev");
    expect(screen.getByRole("link", { name: "Go to next page" })).toHaveClass("next");
    expect(screen.getByText("More pages")).toBeInTheDocument();
  });
});

describe("Tabs", () => {
  it("switches content when a trigger is clicked", async () => {
    render(
      <Tabs defaultValue="one" className="tabs">
        <TabsList className="list">
          <TabsTrigger value="one">One</TabsTrigger>
          <TabsTrigger value="two" className="trig">
            Two
          </TabsTrigger>
        </TabsList>
        <TabsContent value="one">First panel</TabsContent>
        <TabsContent value="two" className="content">
          Second panel
        </TabsContent>
      </Tabs>,
    );
    expect(screen.getByText("First panel")).toBeInTheDocument();
    expect(screen.queryByText("Second panel")).not.toBeInTheDocument();
    expect(document.querySelector('[data-slot="tabs-list"]')).toHaveAttribute("data-variant", "default");
    await userEvent.click(screen.getByRole("tab", { name: "Two" }));
    expect(screen.getByText("Second panel")).toHaveClass("content");
    expect(screen.getByRole("tab", { name: "Two" })).toHaveClass("trig");
    expect(document.querySelector('[data-slot="tabs"]')).toHaveAttribute("data-orientation", "horizontal");
  });

  it("supports the line variant and vertical orientation", () => {
    render(
      <Tabs defaultValue="a" orientation="vertical">
        <TabsList variant="line">
          <TabsTrigger value="a">A</TabsTrigger>
        </TabsList>
        <TabsContent value="a">Panel A</TabsContent>
      </Tabs>,
    );
    expect(document.querySelector('[data-slot="tabs"]')).toHaveAttribute("data-orientation", "vertical");
    expect(document.querySelector('[data-slot="tabs-list"]')).toHaveAttribute("data-variant", "line");
    expect(screen.getByText("Panel A")).toBeInTheDocument();
  });
});
