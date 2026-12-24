import {
  changePasswordSchema,
  isValidTransition,
  REQUEST_STATUSES,
  requestInputSchema,
  responseSchema,
  STATUS_TRANSITIONS,
  toFieldErrors,
  transitionNeedsReason,
} from "@scaffold/shared";
import { describe, expect, it } from "vitest";

const valid = { name: "Jo", email: "Jo@Example.com", subject: "Hello", description: "A long enough text" };

describe("requestInputSchema", () => {
  it("accepts valid input and lowercases the email", () => {
    const parsed = requestInputSchema.parse(valid);
    expect(parsed.email).toBe("jo@example.com");
  });

  it("reports one message per failing field", () => {
    const res = requestInputSchema.safeParse({ name: "J", email: "x", subject: "Hi", description: "short" });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(Object.keys(toFieldErrors(res.error)).sort()).toEqual(["description", "email", "name", "subject"]);
    }
  });

  it("enforces the upper bounds", () => {
    expect(requestInputSchema.safeParse({ ...valid, name: "x".repeat(101) }).success).toBe(false);
    expect(requestInputSchema.safeParse({ ...valid, subject: "x".repeat(151) }).success).toBe(false);
    expect(requestInputSchema.safeParse({ ...valid, description: "x".repeat(5001) }).success).toBe(false);
    expect(requestInputSchema.safeParse({ ...valid, email: `${"a".repeat(250)}@b.co` }).success).toBe(false);
  });
});

describe("other schemas", () => {
  it("limits responses to 5000 characters", () => {
    expect(responseSchema.safeParse({ response: "x".repeat(5000) }).success).toBe(true);
    expect(responseSchema.safeParse({ response: "x".repeat(5001) }).success).toBe(false);
  });

  it("requires 12 characters for a new password", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "a", newPassword: "x".repeat(11) }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "a", newPassword: "x".repeat(12) }).success).toBe(true);
  });

  it("files a path-less issue under _", () => {
    const res = responseSchema.safeParse("nope");
    expect(res.success).toBe(false);
    if (!res.success) expect(toFieldErrors(res.error)._).toBeTruthy();
  });
});

describe("status transitions", () => {
  it("allows exactly the table", () => {
    const allowed = [
      "new>in_progress",
      "in_progress>answered",
      "in_progress>closed",
      "answered>closed",
      "answered>in_progress",
      "closed>in_progress",
    ];
    for (const from of REQUEST_STATUSES) {
      for (const to of REQUEST_STATUSES) {
        expect(isValidTransition(from, to), `${from}>${to}`).toBe(allowed.includes(`${from}>${to}`));
      }
    }
    expect(Object.keys(STATUS_TRANSITIONS)).toHaveLength(4);
  });

  it("needs a reason only when closing from in_progress", () => {
    expect(transitionNeedsReason("in_progress", "closed")).toBe(true);
    expect(transitionNeedsReason("answered", "closed")).toBe(false);
  });
});
