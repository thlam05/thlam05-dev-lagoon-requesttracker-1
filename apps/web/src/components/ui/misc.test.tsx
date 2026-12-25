import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./accordion";
import { AspectRatio } from "./aspect-ratio";
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "./attachment";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "./breadcrumb";
import { Bubble, BubbleContent, BubbleGroup, BubbleReactions } from "./bubble";
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "./button-group";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./collapsible";
import { DirectionProvider, useDirection } from "./direction";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemHeader,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "./item";
import { Kbd, KbdGroup } from "./kbd";
import { Marker, MarkerContent, MarkerIcon } from "./marker";
import { Message, MessageAvatar, MessageContent, MessageFooter, MessageGroup, MessageHeader } from "./message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "./message-scroller";
import { Progress } from "./progress";
import { ScrollArea, ScrollBar } from "./scroll-area";

describe("Accordion", () => {
  it("opens and closes an item from its trigger", async () => {
    render(
      <Accordion type="single" collapsible>
        <AccordionItem value="one">
          <AccordionTrigger>First</AccordionTrigger>
          <AccordionContent>First body</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    expect(screen.queryByText("First body")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "First" }));
    expect(await screen.findByText("First body")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "First" })).toHaveAttribute("data-slot", "accordion-trigger");
    await userEvent.click(screen.getByRole("button", { name: "First" }));
    expect(screen.getByRole("button", { name: "First" })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Collapsible", () => {
  it("toggles its content", async () => {
    render(
      <Collapsible>
        <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        <CollapsibleContent>Hidden text</CollapsibleContent>
      </Collapsible>,
    );
    expect(screen.queryByText("Hidden text")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Toggle" }));
    expect(await screen.findByText("Hidden text")).toHaveAttribute("data-slot", "collapsible-content");
    expect(screen.getByRole("button", { name: "Toggle" })).toHaveAttribute("data-slot", "collapsible-trigger");
  });
});

describe("Breadcrumb", () => {
  it("renders links, the current page, separators and the ellipsis", () => {
    render(
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Home</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <button type="button">Custom</button>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbEllipsis />
          <BreadcrumbItem>
            <BreadcrumbPage>Current</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>,
    );
    expect(screen.getByRole("navigation", { name: "breadcrumb" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("button", { name: "Custom" })).toHaveAttribute("data-slot", "breadcrumb-link");
    expect(screen.getByText("Current")).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("More")).toBeInTheDocument();
  });
});

describe("Bubble and Message", () => {
  it("renders bubble variants, alignment and reactions", () => {
    render(
      <BubbleGroup>
        <Bubble variant="secondary" align="end">
          <BubbleContent>Hello</BubbleContent>
          <BubbleReactions side="top" align="start">
            Likes
          </BubbleReactions>
        </Bubble>
        <Bubble>
          <BubbleContent asChild>
            <a href="/x">Linked</a>
          </BubbleContent>
          <BubbleReactions>Default reactions</BubbleReactions>
        </Bubble>
      </BubbleGroup>,
    );
    expect(screen.getByText("Hello")).toHaveAttribute("data-slot", "bubble-content");
    expect(screen.getByText("Hello").parentElement).toHaveAttribute("data-variant", "secondary");
    expect(screen.getByText("Hello").parentElement).toHaveAttribute("data-align", "end");
    expect(screen.getByText("Likes")).toHaveAttribute("data-side", "top");
    expect(screen.getByText("Default reactions")).toHaveAttribute("data-side", "bottom");
    expect(screen.getByRole("link", { name: "Linked" })).toHaveAttribute("data-slot", "bubble-content");
  });

  it("renders every message part", () => {
    render(
      <MessageGroup>
        <Message align="end">
          <MessageAvatar>AV</MessageAvatar>
          <MessageContent>
            <MessageHeader>Header</MessageHeader>
            Body
            <MessageFooter>Footer</MessageFooter>
          </MessageContent>
        </Message>
        <Message>Default</Message>
      </MessageGroup>,
    );
    expect(screen.getByText("AV")).toHaveAttribute("data-slot", "message-avatar");
    expect(screen.getByText("Header")).toBeInTheDocument();
    expect(screen.getByText("Footer")).toBeInTheDocument();
    expect(screen.getByText("Default")).toHaveAttribute("data-align", "start");
    expect(screen.getByText("Header").closest("[data-slot=message]")).toHaveAttribute("data-align", "end");
  });
});

describe("ButtonGroup", () => {
  it("renders group, text (plain and asChild) and separator", () => {
    render(
      <>
        <ButtonGroup orientation="vertical" aria-label="Actions">
          <ButtonGroupText>Label</ButtonGroupText>
          <ButtonGroupSeparator decorative={false} />
          <ButtonGroupText asChild>
            <span>Child text</span>
          </ButtonGroupText>
        </ButtonGroup>
        <ButtonGroup aria-label="Plain" />
      </>,
    );
    expect(screen.getByRole("group", { name: "Actions" })).toHaveAttribute("data-orientation", "vertical");
    expect(screen.getByText("Label")).toBeInTheDocument();
    expect(screen.getByText("Child text").tagName).toBe("SPAN");
    expect(screen.getByRole("separator")).toBeInTheDocument();
  });
});

describe("DirectionProvider", () => {
  function Probe() {
    return <span>{useDirection()}</span>;
  }

  it("provides the direction from either prop", () => {
    const { rerender } = render(
      <DirectionProvider dir="rtl">
        <Probe />
      </DirectionProvider>,
    );
    expect(screen.getByText("rtl")).toBeInTheDocument();
    rerender(
      <DirectionProvider dir="rtl" direction="ltr">
        <Probe />
      </DirectionProvider>,
    );
    expect(screen.getByText("ltr")).toBeInTheDocument();
  });
});

describe("Item", () => {
  it("renders every part with variants", () => {
    render(
      <ItemGroup>
        <Item variant="outline" size="sm">
          <ItemHeader>Head</ItemHeader>
          <ItemMedia variant="icon">Media</ItemMedia>
          <ItemContent>
            <ItemTitle>Title</ItemTitle>
            <ItemDescription>Description</ItemDescription>
          </ItemContent>
          <ItemActions>Actions</ItemActions>
          <ItemFooter>Foot</ItemFooter>
        </Item>
        <ItemSeparator decorative={false} />
        <Item asChild variant="muted">
          <a href="/x">Linked item</a>
        </Item>
        <Item>Plain</Item>
        <ItemMedia>Default media</ItemMedia>
      </ItemGroup>,
    );
    expect(screen.getByRole("list")).toBeInTheDocument();
    expect(screen.getByText("Media")).toHaveAttribute("data-variant", "icon");
    expect(screen.getByText("Default media")).toHaveAttribute("data-variant", "default");
    expect(screen.getByText("Title")).toBeInTheDocument();
    expect(screen.getByText("Description")).toBeInTheDocument();
    expect(screen.getByText("Actions")).toBeInTheDocument();
    expect(screen.getByText("Head")).toBeInTheDocument();
    expect(screen.getByText("Foot")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Linked item" })).toHaveAttribute("data-variant", "muted");
    expect(screen.getByText("Plain")).toHaveAttribute("data-size", "default");
    expect(screen.getByRole("separator")).toBeInTheDocument();
  });
});

describe("Kbd and Marker", () => {
  it("renders keyboard hints", () => {
    render(
      <KbdGroup>
        <Kbd>Ctrl</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>,
    );
    expect(screen.getByText("Ctrl")).toHaveAttribute("data-slot", "kbd");
    expect(screen.getByText("Ctrl").parentElement).toHaveAttribute("data-slot", "kbd-group");
  });

  it("renders marker variants and asChild", () => {
    render(
      <>
        <Marker variant="separator">
          <MarkerIcon>*</MarkerIcon>
          <MarkerContent>Today</MarkerContent>
        </Marker>
        <Marker variant="border">Bordered</Marker>
        <Marker>Default</Marker>
        <Marker asChild>
          <section>As section</section>
        </Marker>
      </>,
    );
    expect(screen.getByText("Today").parentElement).toHaveAttribute("data-variant", "separator");
    expect(screen.getByText("Bordered")).toHaveAttribute("data-variant", "border");
    expect(screen.getByText("Default")).toHaveAttribute("data-variant", "default");
    expect(screen.getByText("As section").tagName).toBe("SECTION");
    expect(screen.getByText("*")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("Attachment", () => {
  it("renders every part and honours state, size and orientation", () => {
    render(
      <AttachmentGroup>
        <Attachment state="uploading" size="sm" orientation="vertical">
          <AttachmentMedia variant="image">
            <span>img</span>
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>report.pdf</AttachmentTitle>
            <AttachmentDescription>2 MB</AttachmentDescription>
          </AttachmentContent>
          <AttachmentActions>
            <AttachmentAction aria-label="Remove" />
            <AttachmentAction aria-label="Retry" variant="outline" size="icon-sm" />
          </AttachmentActions>
          <AttachmentTrigger aria-label="Open" />
        </Attachment>
        <Attachment size="xs">
          <AttachmentMedia>icon</AttachmentMedia>
          <AttachmentTrigger asChild>
            <a href="/file">Download</a>
          </AttachmentTrigger>
        </Attachment>
        <Attachment>Defaults</Attachment>
      </AttachmentGroup>,
    );
    expect(screen.getByText("report.pdf").closest("[data-slot=attachment]")).toHaveAttribute("data-state", "uploading");
    expect(screen.getByText("img").parentElement).toHaveAttribute("data-variant", "image");
    expect(screen.getByText("icon")).toHaveAttribute("data-variant", "icon");
    expect(screen.getByText("2 MB")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove" })).toHaveAttribute("data-variant", "ghost");
    expect(screen.getByRole("button", { name: "Retry" })).toHaveAttribute("data-variant", "outline");
    expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute("type", "button");
    expect(screen.getByRole("link", { name: "Download" })).not.toHaveAttribute("type");
    expect(screen.getByText("Defaults")).toHaveAttribute("data-state", "done");
    expect(screen.getByText("Defaults")).toHaveAttribute("data-orientation", "horizontal");
  });
});

describe("Progress, ScrollArea, AspectRatio", () => {
  it("renders progress with and without a value", () => {
    const { container, rerender } = render(<Progress value={40} aria-label="Upload" />);
    expect(screen.getByRole("progressbar", { name: "Upload" })).toBeInTheDocument();
    expect(container.querySelector("[data-slot=progress-indicator]")).toHaveStyle({
      transform: "translateX(-60%)",
    });
    rerender(<Progress aria-label="Upload" />);
    expect(container.querySelector("[data-slot=progress-indicator]")).toHaveStyle({
      transform: "translateX(-100%)",
    });
  });

  it("renders scroll area content with an extra horizontal scrollbar", () => {
    const { container } = render(
      <ScrollArea className="h-10" type="always">
        <p>Scrollable text</p>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>,
    );
    expect(screen.getByText("Scrollable text")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=scroll-area]")).toHaveClass("h-10");
    expect(container.querySelector("[data-slot=scroll-area-viewport]")).not.toBeNull();
  });

  it("renders aspect ratio children", () => {
    const { container } = render(
      <AspectRatio ratio={16 / 9}>
        <span>Framed</span>
      </AspectRatio>,
    );
    expect(screen.getByText("Framed")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=aspect-ratio]")).not.toBeNull();
  });
});

describe("MessageScroller", () => {
  it("renders the scroller parts and both button directions", () => {
    const { container } = render(
      <MessageScrollerProvider>
        <MessageScroller className="h-20">
          <MessageScrollerViewport>
            <MessageScrollerContent>
              <MessageScrollerItem scrollAnchor>One</MessageScrollerItem>
              <MessageScrollerItem>Two</MessageScrollerItem>
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton />
          <MessageScrollerButton direction="start" variant="outline" size="icon">
            Top
          </MessageScrollerButton>
          <MessageScrollerButton render={<button type="button" />}>Custom</MessageScrollerButton>
        </MessageScroller>
      </MessageScrollerProvider>,
    );
    expect(screen.getByText("One")).toBeInTheDocument();
    expect(screen.getByText("Two")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=message-scroller]")).not.toBeNull();
    expect(container.querySelector("[data-slot=message-scroller-viewport]")).not.toBeNull();
    expect(container.querySelector("[data-slot=message-scroller-content]")).not.toBeNull();
  });
});
