import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubMatchMedia } from "@/test/match-media";
import { useIsMobile } from "./use-mobile";

function Probe() {
  return <p>{useIsMobile() ? "mobile" : "desktop"}</p>;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useIsMobile", () => {
  it("follows the window width and reacts to media changes", () => {
    const media = stubMatchMedia(false);
    window.innerWidth = 1024;
    const { unmount } = render(<Probe />);
    expect(screen.getByText("desktop")).toBeInTheDocument();

    window.innerWidth = 400;
    act(() => media.fire(true));
    expect(screen.getByText("mobile")).toBeInTheDocument();

    unmount();
    expect(media.listeners.size).toBe(0);
  });

  it("starts as mobile on a narrow window", () => {
    stubMatchMedia(true);
    window.innerWidth = 400;
    render(<Probe />);
    expect(screen.getByText("mobile")).toBeInTheDocument();
  });
});
