import type {
  ClosingReason,
  DashboardCounts,
  FieldErrors,
  Health,
  LoginResult,
  Me,
  Officer,
  OfficerInput,
  OfficerWithPassword,
  PublicStatus,
  RequestInput,
  RequestStatus,
} from "@scaffold/shared";

export interface StaffRequest {
  id: number;
  reference: string;
  name: string;
  email: string;
  subject: string;
  description: string;
  status: RequestStatus;
  response: string | null;
  responseVisible: boolean;
  closingReason: ClosingReason | null;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryItem {
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus;
  officerName: string | null;
  at: string;
}

export interface RequestPage {
  items: StaffRequest[];
  total: number;
  page: number;
  pageSize: number;
}

export interface TransitionBody {
  to: RequestStatus;
  response?: string;
  closingReason?: ClosingReason;
}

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
  dashboard: () => call<DashboardCounts>("GET", "/api/admin/dashboard"),
  officers: () => call<Officer[]>("GET", "/api/admin/officers"),
  createOfficer: (input: OfficerInput) => call<OfficerWithPassword>("POST", "/api/admin/officers", input),
  updateOfficer: (id: number, input: Partial<OfficerInput>) => call<Officer>("PATCH", `/api/admin/officers/${id}`, input),
  resetOfficerPassword: (id: number) => call<OfficerWithPassword>("POST", `/api/admin/officers/${id}/reset-password`),
  deactivateOfficer: (id: number) => call<Officer>("POST", `/api/admin/officers/${id}/deactivate`),
  listRequests: (q: string, status: string, page: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    params.set("page", String(page));
    return call<RequestPage>("GET", `/api/staff/requests?${params}`);
  },
  getRequest: (reference: string) =>
    call<{ request: StaffRequest; history: HistoryItem[] }>("GET", `/api/staff/requests/${encodeURIComponent(reference)}`),
  transition: (reference: string, body: TransitionBody) =>
    call<{ request: StaffRequest }>("POST", `/api/staff/requests/${encodeURIComponent(reference)}/transition`, body),
  submitRequest: (input: RequestInput & { website: string }) =>
    call<{ reference: string }>("POST", "/api/requests", input),
  lookupStatus: (reference: string, email: string) =>
    call<PublicStatus>("POST", "/api/status", { reference, email }),
};
