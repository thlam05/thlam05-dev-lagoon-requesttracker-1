import { z } from "zod";

/**
 * The shared contract. Both the API and the web client import these schemas,
 * so request/response shapes stay in sync without a codegen step.
 */
export const HealthSchema = z.object({ status: z.string() });
export type Health = z.infer<typeof HealthSchema>;

export const ROLES = ["officer", "administrator"] as const;
export type Role = (typeof ROLES)[number];

export const REQUEST_STATUSES = ["new", "in_progress", "answered", "closed"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const CLOSING_REASONS = [
  "Duplicate",
  "Not an information request",
  "Withdrawn by requester",
  "Other",
] as const;
export type ClosingReason = (typeof CLOSING_REASONS)[number];

export const AUDIT_ACTIONS = [
  "sign_in",
  "sign_in_failed",
  "status_change",
  "response_saved",
  "account_created",
  "account_changed",
  "account_deactivated",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const emailSchema = z
  .string({ required_error: "Email is required" })
  .trim()
  .toLowerCase()
  .max(254, "Email must be at most 254 characters")
  .email("Enter a valid email address");

export const requestInputSchema = z.object({
  name: z
    .string({ required_error: "Name is required" })
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters"),
  email: emailSchema,
  subject: z
    .string({ required_error: "Subject is required" })
    .trim()
    .min(5, "Subject must be at least 5 characters")
    .max(150, "Subject must be at most 150 characters"),
  description: z
    .string({ required_error: "Description is required" })
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(5000, "Description must be at most 5000 characters"),
});
export type RequestInput = z.infer<typeof requestInputSchema>;

export const statusLookupSchema = z.object({
  reference: z.string({ required_error: "Reference is required" }).trim().min(1, "Reference is required").max(40),
  email: emailSchema,
});

export interface PublicStatus {
  subject: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  response?: string;
}

export const responseSchema = z.object({
  response: z.string({ required_error: "Response is required" }).max(5000, "Response must be at most 5000 characters"),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ required_error: "Password is required" }).min(1, "Password is required").max(1000),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const MIN_PASSWORD_LENGTH = 12;

export const changePasswordSchema = z.object({
  currentPassword: z.string({ required_error: "Current password is required" }).min(1, "Current password is required").max(1000),
  newPassword: z
    .string({ required_error: "New password is required" })
    .min(MIN_PASSWORD_LENGTH, `New password must be at least ${MIN_PASSWORD_LENGTH} characters`)
    .max(200, "New password must be at most 200 characters"),
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const loginResultSchema = z.object({
  role: z.enum(ROLES),
  mustChangePassword: z.boolean(),
  csrfToken: z.string(),
});
export type LoginResult = z.infer<typeof loginResultSchema>;

export const meSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string(),
  role: z.enum(ROLES),
  mustChangePassword: z.boolean(),
  csrfToken: z.string(),
});
export type Me = z.infer<typeof meSchema>;

export const officerInputSchema = z.object({
  name: z
    .string({ required_error: "Name is required" })
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters"),
  email: emailSchema,
});
export type OfficerInput = z.infer<typeof officerInputSchema>;

export const officerPatchSchema = officerInputSchema.partial();

export interface Officer {
  id: number;
  name: string;
  email: string;
  active: boolean;
  mustChangePassword: boolean;
  createdAt: string;
}

/** Create and reset-password answers: the temporary password is shown once and never stored in clear. */
export interface OfficerWithPassword {
  officer: Officer;
  temporaryPassword: string;
}

export interface DashboardCounts {
  new: number;
  in_progress: number;
  answered: number;
  closed: number;
  total: number;
}

/** Validation errors are always returned as 422 {"errors":{"field":"message"}}. */
export type FieldErrors = Record<string, string>;

export function toFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    out[key] ??= issue.message;
  }
  return out;
}

/**
 * Status transitions an officer may make (requirements table 2.3). Anything not listed is
 * invalid. Closing from in_progress needs a closing reason.
 */
export const STATUS_TRANSITIONS: Record<RequestStatus, readonly RequestStatus[]> = {
  new: ["in_progress"],
  in_progress: ["answered", "closed"],
  answered: ["closed", "in_progress"],
  closed: ["in_progress"],
};

export function isValidTransition(from: RequestStatus, to: RequestStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export function transitionNeedsReason(from: RequestStatus, to: RequestStatus): boolean {
  return from === "in_progress" && to === "closed";
}
