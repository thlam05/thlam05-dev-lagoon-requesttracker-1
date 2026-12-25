import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatMoney, formatNumber, formatRelative } from "./format";

describe("format", () => {
  it("formats dates from strings, numbers and Date objects", () => {
    const d = new Date(2024, 2, 12, 10, 32);
    expect(formatDate(d)).toBe("Mar 12, 2024");
    expect(formatDate(d.getTime())).toBe("Mar 12, 2024");
    expect(formatDate(d.toISOString())).toBe("Mar 12, 2024");
  });

  it("formats date and time", () => {
    expect(formatDateTime(new Date(2024, 2, 12, 10, 32))).toMatch(/^Mar 12, 2024, 10:32\sAM$/);
  });

  it("formats relative times across every unit", () => {
    const now = new Date(2024, 5, 15, 12, 0, 0);
    const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);
    expect(formatRelative(ago(5), now)).toBe("5 seconds ago");
    expect(formatRelative(ago(120), now)).toBe("2 minutes ago");
    expect(formatRelative(ago(7200), now)).toBe("2 hours ago");
    expect(formatRelative(ago(3 * 86400), now)).toBe("3 days ago");
    expect(formatRelative(ago(14 * 86400), now)).toBe("2 weeks ago");
    expect(formatRelative(ago(70 * 86400), now)).toBe("2 months ago");
    expect(formatRelative(ago(800 * 86400), now)).toBe("2 years ago");
    expect(formatRelative(new Date(now.getTime() + 2 * 3600 * 1000), now)).toBe("in 2 hours");
  });

  it("formats relative time against the current clock by default", () => {
    expect(formatRelative(new Date(Date.now() - 3 * 86400 * 1000))).toBe("3 days ago");
  });

  it("formats money with whole units, cents, explicit decimals and currency", () => {
    expect(formatMoney(1440)).toBe("$1,440");
    expect(formatMoney(12.5)).toBe("$12.50");
    expect(formatMoney(3, { decimals: 2 })).toBe("$3.00");
    expect(formatMoney(1000, { currency: "EUR" })).toContain("1,000");
  });

  it("formats numbers with grouping and optional decimals", () => {
    expect(formatNumber(12480)).toBe("12,480");
    expect(formatNumber(1.2345, 2)).toBe("1.23");
  });
});
