import { describe, expect, it } from "vitest";
import { activeHref } from "./nav";

describe("activeHref", () => {
  const hrefs = ["/", "/requests", "/requests/archive"];

  it("matches the root only on the root", () => {
    expect(activeHref("/", hrefs)).toBe("/");
    expect(activeHref("/other", hrefs)).toBeUndefined();
  });

  it("matches a page and its children, preferring the longest href", () => {
    expect(activeHref("/requests", hrefs)).toBe("/requests");
    expect(activeHref("/requests/IR-1", hrefs)).toBe("/requests");
    expect(activeHref("/requests/archive/2", hrefs)).toBe("/requests/archive");
  });

  it("does not match a sibling that merely shares a prefix", () => {
    expect(activeHref("/requestsx", hrefs)).toBeUndefined();
  });
});
