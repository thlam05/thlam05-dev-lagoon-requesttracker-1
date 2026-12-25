import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "@/components/theme-provider";
import { stubMatchMedia } from "@/test/match-media";
import { Alert, AlertDescription, AlertTitle } from "./alert";
import { Avatar, AvatarBadge, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarImage } from "./avatar";
import { Badge } from "./badge";
import { Button } from "./button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "./empty";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "./field";
import { Input } from "./input";
import { Label } from "./label";
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from "./native-select";
import { Separator } from "./separator";
import { Skeleton } from "./skeleton";
import { Toaster } from "./sonner";
import { Spinner } from "./spinner";
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "./table";
import { Textarea } from "./textarea";

beforeEach(() => {
  stubMatchMedia(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Button", () => {
  it("applies variant and size data attributes", () => {
    render(
      <>
        <Button variant="destructive" size="lg">
          Delete
        </Button>
        <Button variant="link" size="icon-xs" aria-label="Tiny" />
      </>,
    );
    expect(screen.getByRole("button", { name: "Delete" })).toHaveAttribute("data-variant", "destructive");
    expect(screen.getByRole("button", { name: "Delete" })).toHaveAttribute("data-size", "lg");
    expect(screen.getByRole("button", { name: "Tiny" })).toHaveAttribute("data-size", "icon-xs");
  });

  it("renders as the child element with asChild and ignores clicks when disabled", async () => {
    const onClick = vi.fn();
    render(
      <>
        <Button asChild>
          <a href="/somewhere">Go</a>
        </Button>
        <Button disabled onClick={onClick}>
          Off
        </Button>
      </>,
    );
    expect(screen.getByRole("link", { name: "Go" })).toHaveAttribute("data-slot", "button");
    await userEvent.click(screen.getByRole("button", { name: "Off" }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Badge", () => {
  it("renders variants and can be a link", () => {
    render(
      <>
        <Badge>Default</Badge>
        <Badge variant="outline" className="extra">
          Outline
        </Badge>
        <Badge asChild>
          <a href="/x">Linked</a>
        </Badge>
      </>,
    );
    expect(screen.getByText("Default")).toHaveAttribute("data-variant", "default");
    expect(screen.getByText("Outline")).toHaveClass("extra");
    expect(screen.getByRole("link", { name: "Linked" })).toHaveAttribute("data-slot", "badge");
  });
});

describe("Alert", () => {
  it("renders title and description with both variants", () => {
    render(
      <>
        <Alert>
          <AlertTitle>Heads up</AlertTitle>
          <AlertDescription>Something happened</AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <AlertTitle>Broken</AlertTitle>
        </Alert>
      </>,
    );
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    expect(screen.getByText("Something happened")).toBeInTheDocument();
  });
});

describe("Avatar", () => {
  it("shows the fallback when the image cannot load, plus badge and group parts", () => {
    render(
      <AvatarGroup>
        <Avatar size="lg">
          <AvatarImage src="/missing.png" alt="Olivia" />
          <AvatarFallback>OO</AvatarFallback>
          <AvatarBadge>1</AvatarBadge>
        </Avatar>
        <Avatar size="sm">
          <AvatarFallback>AA</AvatarFallback>
        </Avatar>
        <AvatarGroupCount>+3</AvatarGroupCount>
      </AvatarGroup>,
    );
    expect(screen.getByText("OO")).toBeInTheDocument();
    expect(screen.getByText("AA")).toBeInTheDocument();
    expect(screen.getByText("+3")).toBeInTheDocument();
    expect(screen.getByText("1")).toHaveAttribute("data-slot", "avatar-badge");
  });
});

describe("Card", () => {
  it("renders every part", () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Title</CardTitle>
          <CardDescription>Description</CardDescription>
          <CardAction>Action</CardAction>
        </CardHeader>
        <CardContent>Content</CardContent>
        <CardFooter>Footer</CardFooter>
      </Card>,
    );
    for (const text of ["Title", "Description", "Action", "Content", "Footer"]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });
});

describe("Empty", () => {
  it("renders every part with both media variants", () => {
    render(
      <Empty>
        <EmptyHeader>
          <EmptyMedia>Plain media</EmptyMedia>
          <EmptyMedia variant="icon">Icon media</EmptyMedia>
          <EmptyTitle>Nothing here</EmptyTitle>
          <EmptyDescription>Add something</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>Next steps</EmptyContent>
      </Empty>,
    );
    expect(screen.getByText("Plain media")).toHaveAttribute("data-variant", "default");
    expect(screen.getByText("Icon media")).toHaveAttribute("data-variant", "icon");
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.getByText("Add something")).toBeInTheDocument();
    expect(screen.getByText("Next steps")).toBeInTheDocument();
  });
});

describe("Field", () => {
  it("lays out a labelled input with description and separators", () => {
    render(
      <FieldSet>
        <FieldLegend variant="label">Contact</FieldLegend>
        <FieldGroup>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <FieldDescription>We never share it</FieldDescription>
            </FieldContent>
            <Input id="email" />
          </Field>
          <Field orientation="responsive">
            <FieldTitle>Title only</FieldTitle>
          </Field>
          <FieldSeparator />
          <FieldSeparator>or</FieldSeparator>
        </FieldGroup>
      </FieldSet>,
    );
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByText("We never share it")).toBeInTheDocument();
    expect(screen.getByText("Title only")).toBeInTheDocument();
    expect(screen.getByText("or")).toHaveAttribute("data-slot", "field-separator-content");
    expect(screen.getByText("Contact")).toHaveAttribute("data-variant", "label");
  });

  it("renders FieldError from children, one error, many errors, or nothing", () => {
    const { rerender } = render(<FieldError>Custom message</FieldError>);
    expect(screen.getByRole("alert")).toHaveTextContent("Custom message");

    rerender(<FieldError errors={[{ message: "Required" }, { message: "Required" }]} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Required");
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();

    rerender(<FieldError errors={[{ message: "Too short" }, { message: "Needs a digit" }, undefined]} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);

    rerender(<FieldError errors={[]} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    rerender(<FieldError />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("form controls", () => {
  it("accepts typing in Input and Textarea and ties Label to them", async () => {
    render(
      <>
        <Label htmlFor="name">Name</Label>
        <Input id="name" />
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" />
      </>,
    );
    await userEvent.type(screen.getByLabelText("Name"), "Ada");
    await userEvent.type(screen.getByLabelText("Notes"), "Hello");
    expect(screen.getByLabelText("Name")).toHaveValue("Ada");
    expect(screen.getByLabelText("Notes")).toHaveValue("Hello");
  });

  it("selects options in NativeSelect, with groups and both sizes", async () => {
    render(
      <>
        <NativeSelect aria-label="Status">
          <NativeSelectOption value="">Any</NativeSelectOption>
          <NativeSelectOptGroup label="Open">
            <NativeSelectOption value="new">New</NativeSelectOption>
          </NativeSelectOptGroup>
        </NativeSelect>
        <NativeSelect aria-label="Small" size="sm" disabled>
          <NativeSelectOption value="a">A</NativeSelectOption>
        </NativeSelect>
      </>,
    );
    await userEvent.selectOptions(screen.getByLabelText("Status"), "new");
    expect(screen.getByLabelText("Status")).toHaveValue("new");
    expect(screen.getByLabelText("Small")).toHaveAttribute("data-size", "sm");
    expect(screen.getByLabelText("Small")).toBeDisabled();
  });
});

describe("Separator, Skeleton, Spinner", () => {
  it("renders them", () => {
    const { container } = render(
      <>
        <Separator orientation="vertical" decorative={false} />
        <Skeleton className="h-4" />
        <Spinner className="extra" />
      </>,
    );
    expect(screen.getByRole("separator")).toHaveAttribute("aria-orientation", "vertical");
    expect(container.querySelector("[data-slot=skeleton]")).not.toBeNull();
    expect(screen.getByRole("status", { name: "Loading" })).toHaveClass("extra");
  });
});

describe("Table", () => {
  it("renders every part", () => {
    render(
      <Table>
        <TableCaption>Requests</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Reference</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>IR-1</TableCell>
          </TableRow>
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell>Total 1</TableCell>
          </TableRow>
        </TableFooter>
      </Table>,
    );
    expect(screen.getByRole("columnheader", { name: "Reference" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "IR-1" })).toBeInTheDocument();
    expect(screen.getByText("Total 1")).toBeInTheDocument();
    expect(screen.getByText("Requests")).toBeInTheDocument();
  });
});

describe("Toaster", () => {
  it("shows a toast with the app's theme", async () => {
    render(
      <ThemeProvider>
        <Toaster />
      </ThemeProvider>,
    );
    toast.success("Saved officer");
    expect(await screen.findByText("Saved officer")).toBeInTheDocument();
  });

  it("falls back to the system theme outside a provider", () => {
    const { container } = render(<Toaster />);
    expect(container).toBeInTheDocument();
  });
});
