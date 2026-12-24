import type { FieldErrors, Health, LoginResult, Me, PublicStatus, RequestInput } from "@scaffold/shared";

/** A failed API call. `errors` is set for 422 validation responses. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: FieldErrors,
  ) {
    super(message);
  }
}

let csrfToken = "";
export const setCsrfToken = (token: string) => {
  csrfToken = token;
};

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["X-CSRF-Token"] = csrfToken;
  const res = await fetch(path, {
    method,
    headers,
    credentials: "same-origin",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? data?.message ?? `Request failed (${res.status})`, data?.errors);
  }
  return data as T;
}

// Typed API client. Types come from @scaffold/shared, so a contract change
// surfaces as a type error on both sides.
export const api = {
  health: () => call<Health>("GET", "/api/health"),
  login: (email: string, password: string) => call<LoginResult>("POST", "/api/auth/login", { email, password }),
  logout: () => call<void>("POST", "/api/auth/logout"),
  me: () => call<Me>("GET", "/api/auth/me"),
  changePassword: (currentPassword: string, newPassword: string) =>
    call<void>("POST", "/api/auth/change-password", { currentPassword, newPassword }),
  submitRequest: (input: RequestInput & { website: string }) =>
    call<{ reference: string }>("POST", "/api/requests", input),
  lookupStatus: (reference: string, email: string) =>
    call<PublicStatus>("POST", "/api/status", { reference, email }),
};
